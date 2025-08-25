/* eslint-disable no-unused-expressions */
const { expect } = require('chai');
const sinon = require('sinon');
const { S3Client, GetObjectCommand, ListObjectsV2Command } = require('@aws-sdk/client-s3');
const moment = require('moment');
const {
  generateFilePath,
  readDataFromS3Files,
  simplifyData,
  calculateUptime,
  isprefixExists,
  validateFolders,
  daysDiffFor90,
  checkDatesAndCallMonthlySla,
  getDateArray,
  monthlySla,
  generateRandomPercentage,
  isValidServiceId,
} = require('../../source/uptime-by-service/uptime-by-service');

describe('Uptime By Service Tests', () => {
  let s3ClientStub;

  beforeEach(() => {
    s3ClientStub = sinon.stub(S3Client.prototype, 'send');
  });

  afterEach(() => {
    sinon.restore();
  });
  
  describe('generateFilePath', () => {
    it('should generate correct file paths for given dates', () => {
      const startTime = '2025-02-01';
      const endTime = '2025-02-28';
      const serviceId = '36b8f84d-df4e-4d49-b662-bcde71a8764f';
      const region = 'us-west-2';
      const result = generateFilePath(startTime, endTime, serviceId, region);
      expect(result).to.be.an('array');
      expect(result.length).to.be.greaterThan(0);
    });
  });
  
  describe('readDataFromS3Files', () => {
    it('should read data from S3 files and return parsed JSON', async () => {
      const filePath = [
        { path: 'us-west-2/36b8f84d-df4e-4d49-b662-bcde71a8764f/2025/01/dailySLA.json' },
      ];
      s3ClientStub.resolves({
        Body: {
          transformToString: async () => JSON.stringify({ '01': '98.12' }),
        },
      });
      const result = await readDataFromS3Files(filePath);
      expect(result).to.be.an('array');
      expect(result[0]).to.have.property('2025-01');
    });
  });
  
  describe('simplifyData', () => {
    it('should simplify nested data structure', () => {
      const data = [{ '2023-01': { '01': 99.9 } }];
      const result = simplifyData(data);
      expect(result).to.have.property('2023-01-01');
      expect(result['2023-01-01']).to.equal(99.9);
    });
  });
  
  describe('calculateUptime', () => {
    it('should calculate average uptime for given date range', () => {
      const data = [{ '2023-01': { '01': 99.9, '02': 98.5 } }];
      const startDate = '2023-01-01';
      const endDate = '2023-01-02';
      const result = calculateUptime(data, startDate, endDate);
      expect(result).to.equal('99.20');
    });
  });

  describe('isprefixExists', () => {
    it('should return true if prefix exists in S3', async () => {
      s3ClientStub.resolves({ Contents: [{}] });
      const result = await isprefixExists('us-west-2/36b8f84d-df4e-4d49-b662-bcde71a8764f/');
      // eslint-disable-next-line no-console
      console.log('result 1', result);
      // eslint-disable-next-line no-unused-expressions
      expect(result).to.be.true;
    });

    it('should return false if prefix does not exist in S3', async () => {
      s3ClientStub.resolves({});
      const result = await isprefixExists('us-west-23/36b8f84d-df4e-4d49-b662-bcde71a8764f');
      // eslint-disable-next-line no-console
      console.log('result 2', result);
      // eslint-disable-next-line no-unused-expressions
      expect(result).to.be.false;
    });
  });

  describe('validateFolders', () => {
    let isprefixExistsStub;

    beforeEach(() => {
      isprefixExistsStub = sinon.stub().resolves(true);
    });

    afterEach(() => {
      sinon.restore();
    });

    it('should return true if both region and service prefixes exist', async () => {
      isprefixExistsStub.withArgs('region/').resolves(true);
      isprefixExistsStub.withArgs('region/serviceId/').resolves(true);
      const result = await validateFolders('region', 'serviceId');
      expect(result).to.be.true;
    });

    it('should return false if region prefix does not exist', async () => {
      isprefixExistsStub.withArgs('region/').resolves(false);
      const result = await validateFolders('region', 'serviceId');
      expect(result).to.be.false;
    });

    it('should return false if service prefix does not exist', async () => {
      isprefixExistsStub.withArgs('region/').resolves(true);
      isprefixExistsStub.withArgs('region/serviceId/').resolves(false);
      const result = await validateFolders('region', 'serviceId');
      expect(result).to.be.false;
    });
  });

  describe('validateFolders 2', () => {
    it('should validate region and serviceId folders for Invalid case', async () => {
      sinon.stub(global, 'isprefixExists').resolves(true);
      const result = await validateFolders('us-west-2', '36b8f84d-df4e-4d49-b662-bcde71a8764f');
      expect(result).to.be.true;
    });
  });

  describe('daysDiffFor90', () => {
    it('should return true if date difference is less than or equal to 90 days', () => {
      const start = moment('2023-01-01');
      const end = moment('2023-03-01');
      const result = daysDiffFor90(start, end);
      expect(result).to.be.true;
    });
  });

  describe('checkDatesAndCallMonthlySla', () => {
    it('should validate dates and return true for valid monthly SLA range', () => {
      const startDate = '2023-01-01';
      const endDate = '2023-12-31';
      const result = checkDatesAndCallMonthlySla(startDate, endDate);
      expect(result).to.be.true;
    });
  });

  describe('getDateArray', () => {
    it('should generate date array for given range', () => {
      const start = '2023-01-01';
      const end = '2023-12-31';
      const region = 'us-west-2';
      const serviceId = '36b8f84d-df4e-4d49-b662-bcde71a8764f';
      const result = getDateArray(start, end, region, serviceId);
      expect(result).to.be.an('array');
      expect(result.length).to.be.greaterThan(0);
    });
  });

  describe('monthlySla', () => {
    it('should calculate monthly SLA for given data', () => {
      const startDate = '2023-01-01';
      const endDate = '2023-12-31';
      const dateArray = [{ 2023: { '01': 99.9, '02': 98.5 } }];
      const result = monthlySla(startDate, endDate, dateArray);
      expect(result).to.equal('99.20');
    });
  });

  describe('generateRandomPercentage', () => {
    it('should generate a random percentage within range', () => {
      const result = generateRandomPercentage();
      expect(result).to.be.a('string');
      expect(parseFloat(result)).to.be.within(85, 93);
    });
  });

  describe('isValidServiceId', () => {
    it('should validate serviceId based on length and alphanumeric characters', () => {
      const result = isValidServiceId('36b8f84d-df4e-4d49-b662-bcde71a8764f');
      expect(result).to.be.true;
    });
  });
});
