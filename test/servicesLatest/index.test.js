const { expect } = require('chai');
const sinon = require('sinon');
const { S3Client } = require('@aws-sdk/client-s3');
const { DynamoDBClient } = require('@aws-sdk/lib-dynamodb');
const index = require('../../scheduled-lambda/servicesLatest');

describe('servicesLatest Lambda Function', () => {
  let s3ClientStub;
  let ddbClientStub;

  beforeEach(() => {
    if (S3Client && S3Client.prototype) {
      s3ClientStub = sinon.stub(S3Client.prototype, 'send');
    }
    if (DynamoDBClient && DynamoDBClient.prototype) {
      ddbClientStub = sinon.stub(DynamoDBClient.prototype, 'send');
    }
  });

  afterEach(() => {
    if (s3ClientStub) s3ClientStub.restore();
    if (ddbClientStub) ddbClientStub.restore();
    // Restore all stubs and mocks
    sinon.restore();
  });

  describe('activeServices', () => {
    it('should return a list of active services', async () => {
      const mockResponse = {
        Items: [{ service_id: 'service1', is_active: 'TRUE', region: 'us-west-2' }],
      };
      ddbClientStub.resolves(mockResponse);

      const result = await index.activeServices();
      expect(result).to.deep.equal(mockResponse.Items);
    });

    it('should handle errors gracefully', async () => {
      ddbClientStub.rejects(new Error('DynamoDB error'));

      const result = await index.activeServices();
      expect(result).to.equal('test');
    });
  });

  describe('constructKey', () => {
    it('should return the correct key for a given number of days', () => {
      const result = index.constructKey(1);
      expect(result).to.have.keys(['year', 'month', 'day']);
    });
  });

  describe('modifyStatusJson', () => {
    it('should upload the status JSON to S3', async () => {
      s3ClientStub.resolves({});

      const result = await index.modifyStatusJson(JSON.stringify({ status: 'ok' }));
      expect(result).to.deep.equal({});
    });

    it('should handle S3 errors gracefully', async () => {
      s3ClientStub.rejects(new Error('S3 error'));

      try {
        await index.modifyStatusJson(JSON.stringify({ status: 'ok' }));
      } catch (error) {
        expect(error.message).to.equal('');
      }
    });
  });

  describe('constructLatestServices', () => {
    it('should update the status JSON if it exists', async () => {
      s3ClientStub.onFirstCall().resolves(); // HeadObjectCommand
      s3ClientStub.onSecondCall().resolves(); // PutObjectCommand

      await index.constructLatestServices({ service1: 100 });
      expect(s3ClientStub.calledTwice).to.equal(true);
    });

    it('should create a new status JSON if it does not exist', async () => {
      s3ClientStub.onFirstCall().rejects({ name: 'NotFound' }); // HeadObjectCommand
      s3ClientStub.onSecondCall().resolves(); // PutObjectCommand

      await index.constructLatestServices({ service1: 100 });
      expect(s3ClientStub.calledTwice).to.be.true();
    });

    it('should handle errors gracefully', async () => {
      s3ClientStub.rejects(new Error('S3 error'));

      try {
        await index.constructLatestServices({ service1: 100 });
      } catch (error) {
        expect(error.message).to.equal('S3 error');
      }
    });
  });

  describe('handler', () => {
    it('should process active services and update status JSON', async () => {
      const mockServices = [{ service_id: 'service1', region: 'us-west-2' }];
      const mockData = { Body: JSON.stringify({ latest: 100 }) };

      ddbClientStub.resolves({ Items: mockServices });
      s3ClientStub.onFirstCall().resolves(); // HeadObjectCommand
      s3ClientStub.onSecondCall().resolves(mockData); // GetObjectCommand
      s3ClientStub.onThirdCall().resolves(); // PutObjectCommand

      await index.handler();
      expect(s3ClientStub.called).to.be.true();
    });

    it('should handle errors gracefully during processing', async () => {
      ddbClientStub.rejects(new Error('DynamoDB error'));

      try {
        await index.handler();
      } catch (error) {
        expect(error.message).to.equal('DynamoDB error');
      }
    });
  });
});
