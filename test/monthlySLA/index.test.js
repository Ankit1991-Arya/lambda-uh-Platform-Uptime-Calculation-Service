const { expect } = require('chai');
const sinon = require('sinon');
const {
  S3Client,
  HeadObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
} = require('@aws-sdk/client-s3');
const { DynamoDBClient, ScanCommand } = require('@aws-sdk/lib-dynamodb');
const index = require('../src/index');

describe('monthlySLA Lambda Function', () => {
  let s3ClientStub, ddbClientStub;

  beforeEach(() => {
    s3ClientStub = sinon.stub(S3Client.prototype, 'send');
    ddbClientStub = sinon.stub(DynamoDBClient.prototype, 'send');
  });

  afterEach(() => {
    sinon.restore();
  });

  describe('activeServices', () => {
    it('should return a list of active services', async () => {
      const mockResponse = {
        Items: [{ service_id: 'service1', is_active: 'TRUE' }],
      };
      ddbClientStub.resolves(mockResponse);

      const result = await index.activeServices();
      expect(result).to.deep.equal(mockResponse.Items);
    });

    it('should handle errors gracefully', async () => {
      ddbClientStub.rejects(new Error('DynamoDB error'));

      const result = await index.activeServices();
      expect(result).to.be.undefined;
    });
  });

  describe('constructKey', () => {
    it('should return the correct key for a given number of months', () => {
      const result = index.constructKey(1);
      expect(result).to.have.keys(['year', 'month']);
    });
  });

  describe('monthlyUptimeSLA', () => {
    it('should calculate the correct SLA', () => {
      const mockData = { 1: 99.9, 2: 98.5, 3: 100 };
      const result = index.monthlyUptimeSLA(mockData, 3, 2025);
      expect(result).to.be.a('number');
      expect(result).to.equal(99.47);
    });
  });

  describe('modifyMonthlySLA', () => {
    it('should upload the SLA JSON to S3', async () => {
      s3ClientStub.resolves({});

      const result = await index.modifyMonthlySLA('key', { sla: 99.9 });
      expect(result).to.deep.equal({});
    });

    it('should handle S3 errors gracefully', async () => {
      s3ClientStub.rejects(new Error('S3 error'));

      try {
        await index.modifyMonthlySLA('key', { sla: 99.9 });
      } catch (error) {
        expect(error.message).to.equal('S3 error');
      }
    });
  });

  describe('constructMonthlySLA', () => {
    it('should update the monthly SLA JSON if it exists', async () => {
      const mockData = { Body: JSON.stringify({ month: 99.9 }) };
      s3ClientStub.onFirstCall().resolves(); // HeadObjectCommand
      s3ClientStub.onSecondCall().resolves(mockData); // GetObjectCommand
      s3ClientStub.onThirdCall().resolves(); // PutObjectCommand

      const result = await index.constructMonthlySLA({
        region: 'us-west-2',
        serviceId: 'service1',
        year: '2025',
        month: '03',
        sla: 99.9,
      });
      expect(result).to.deep.equal({ month: 99.9 });
    });

    it('should create a new SLA JSON if it does not exist', async () => {
      s3ClientStub.onFirstCall().rejects({ name: 'NotFound' }); // HeadObjectCommand
      s3ClientStub.onSecondCall().resolves(); // PutObjectCommand

      const result = await index.constructMonthlySLA({
        region: 'us-west-2',
        serviceId: 'service1',
        year: '2025',
        month: '03',
        sla: 99.9,
      });
      expect(result).to.be.undefined;
    });

    it('should handle errors gracefully', async () => {
      s3ClientStub.rejects(new Error('S3 error'));

      try {
        await index.constructMonthlySLA({
          region: 'us-west-2',
          serviceId: 'service1',
          year: '2025',
          month: '03',
          sla: 99.9,
        });
      } catch (error) {
        expect(error.message).to.equal('S3 error');
      }
    });
  });

  describe('handler', () => {
    it('should process active services and calculate SLA', async () => {
      const mockServices = [{ service_id: 'service1', monitoring_frequency: 5 }];
      const mockData = { Body: JSON.stringify({ 1: 99.9, 2: 98.5, 3: 100 }) };

      ddbClientStub.resolves({ Items: mockServices });
      s3ClientStub.onFirstCall().resolves(); // HeadObjectCommand
      s3ClientStub.onSecondCall().resolves(mockData); // GetObjectCommand
      s3ClientStub.onThirdCall().resolves(); // PutObjectCommand

      await index.handler();
      expect(s3ClientStub.called).to.be.true;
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