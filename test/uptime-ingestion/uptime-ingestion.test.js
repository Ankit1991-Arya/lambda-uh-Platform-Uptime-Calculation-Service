/* eslint-disable func-names */
const { expect } = require('chai');
const sinon = require('sinon');
const { S3Client } = require('@aws-sdk/client-s3');
const { DynamoDBClient } = require('@aws-sdk/lib-dynamodb');
const uptimeIngestion = require('../../source/uptime-ingestion/uptime-ingestion');

describe('Uptime Ingestion Lambda Function', () => {
  let s3ClientStub;
  let dynamoDBClientStub;

  beforeEach(() => {
    if (S3Client && S3Client.prototype) {
      s3ClientStub = sinon.stub(S3Client.prototype, 'send');
    }
    if (DynamoDBClient && DynamoDBClient.prototype) {
      dynamoDBClientStub = sinon.stub(DynamoDBClient.prototype, 'send');
    }
  });

  afterEach(() => {
    sinon.restore();
  });

  describe('handler', () => {
    it('should process records successfully', async () => {
      const mockEvent = {
        Records: [
          {
            body: JSON.stringify({
              service_name: 'serviceA',
              status: 1,
              timestamp: 1743460800,
            }),
          },
        ],
      };

      sinon.stub(uptimeIngestion, 'validateAccess').resolves(true);
      sinon.stub(uptimeIngestion, 'getDynomoServiceId').resolves('serviceA-id');

      const result = await uptimeIngestion.handler(mockEvent);
      expect(result).to.equal('Successfully processed 1 records.');
    });

    it('should skip records with missing parameters', async () => {
      const mockEvent = {
        Records: [
          {
            body: JSON.stringify({
              service_name: '',
              status: 0,
              timestamp: 0,
            }),
          },
        ],
      };

      const result = await uptimeIngestion.handler(mockEvent);
      expect(result).to.equal('Successfully processed 1 records.');
    });

    it('should handle errors gracefully', async function () {
      this.timeout(5000);
      const mockEvent = {
        Records: [
          {
            body: JSON.stringify({
              service_name: 'serviceA',
              status: 1,
              timestamp: 1743460800,
            }),
          },
        ],
      };

      sinon.stub(uptimeIngestion, 'validateAccess').rejects(new Error('Validation error'));

      const result = await uptimeIngestion.handler(mockEvent);
      return expect(result).to.be.true;
    });
  });

  describe('validateAccess', () => {
    it('should return true if service exists in DynamoDB', async () => {
      const mockResponse = { Items: [{ service_name: 'serviceA' }] };
      dynamoDBClientStub.resolves(mockResponse);

      const result = await uptimeIngestion.validateAccess('serviceA');
      return expect(result).to.be.true;
    });

    it('should return false if service does not exist in DynamoDB', async () => {
      const mockResponse = { Items: [] };
      dynamoDBClientStub.resolves(mockResponse);

      const result = await uptimeIngestion.validateAccess('serviceA');
      return expect(result).to.be.false;
    });

    it('should handle DynamoDB errors gracefully', async () => {
      dynamoDBClientStub.rejects(new Error('DynamoDB error'));

      try {
        await uptimeIngestion.validateAccess('serviceA');
      } catch (error) {
        expect(error.message).to.equal('DynamoDB error');
      }
    });
  });

  describe('getDynomoServiceId', () => {
    it('should return the service ID if found in DynamoDB', async () => {
      const mockResponse = { Items: [{ service_id: 'serviceA-id' }] };
      dynamoDBClientStub.resolves(mockResponse);

      const result = await uptimeIngestion.getDynomoServiceId('serviceA');
      expect(result).to.equal('serviceA-id');
    });

    it('should return null if service ID is not found', async () => {
      const mockResponse = { Items: [] };
      dynamoDBClientStub.resolves(mockResponse);

      const result = await uptimeIngestion.getDynomoServiceId('serviceA');
      return expect(result).to.be.null;
    });
  });

  describe('storeDatapointsJson', () => {
    it('should store data in S3 successfully', async () => {
      s3ClientStub.resolves();

      await uptimeIngestion.storeDatapointsJson('datapointsKey', { key: 'value' });
      return expect(s3ClientStub.calledOnce).to.be.true;
    });

    it('should handle S3 errors gracefully', async () => {
      s3ClientStub.rejects(new Error('S3 error'));

      try {
        await uptimeIngestion.storeDatapointsJson('datapointsKey', { key: 'value' });
      } catch (error) {
        expect(error.message).to.equal('S3 error');
      }
    });
  });
});
