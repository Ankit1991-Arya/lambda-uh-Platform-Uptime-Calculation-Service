const { expect } = require('chai');
const sinon = require('sinon');
const { DynamoDBDocumentClient } = require('@aws-sdk/lib-dynamodb');
const { handler } = require('../../source/serviceRegistration/invoke-lambda');

describe('invoke-lambda handler', () => {
  let dynamoDBDocClientStub;

  beforeEach(() => {
    dynamoDBDocClientStub = sinon.stub(DynamoDBDocumentClient.prototype, 'send');
  });

  afterEach(() => {
    sinon.restore();
  });

  it('should return 400 for missing required parameters', async () => {
    const mockEvent = {
      service_name: '',
      service_description: '',
      service_owner_team: '',
      service_owner_team_POC: '',
      committed_sla: '',
      monitoring_frequency: '',
      region: '',
      isGlobalService: '',
    };

    const result = await handler(mockEvent);
    expect(result.statusCode).to.equal(400);
    expect(result.body).to.equal('{"message": "Invalid request parameters"}');
  });

  it('should update existing service data successfully', async () => {
    const mockEvent = {
      service_name: 'ServiceA',
      service_description: 'Updated description',
      service_owner_team: 'Team A',
      service_owner_team_POC: 'POC A',
      committed_sla: '99.9',
      monitoring_frequency: '5',
      region: 'us-west-2',
      isGlobalService: 'true',
    };

    dynamoDBDocClientStub
      .onFirstCall()
      .resolves({ Items: [{ service_name: 'existing_service' }] }) // ScanCommand
      .onSecondCall()
      .resolves(); // UpdateCommand

    const result = await handler(mockEvent);
    expect(result.statusCode).to.equal(200);
    expect(JSON.parse(result.body)).to.deep.equal(mockEvent);
  });

  it('should insert new service data successfully', async () => {
    const mockEvent = {
      service_name: 'service D',
      service_description: 'New service description',
      service_owner_team: 'Team B',
      service_owner_team_POC: 'POC B',
      committed_sla: '99.5',
      monitoring_frequency: '10',
      region: 'us-east-2',
      isGlobalService: 'false',
    };

    dynamoDBDocClientStub
      .onFirstCall()
      .resolves({ Items: [] }) // ScanCommand
      .onSecondCall()
      .resolves(); // PutCommand

    const result = await handler(mockEvent);
    expect(result.statusCode).to.equal(200);
    expect(JSON.parse(result.body)).to.deep.equal(mockEvent);
  });

  it('should handle DynamoDB errors gracefully', async () => {
    const mockEvent = {
      service_name: 'error_service',
      service_description: 'Error service description',
      service_owner_team: 'Team C',
      service_owner_team_POC: 'POC C',
      committed_sla: '99.0',
      monitoring_frequency: '10',
      region: 'eu-central-1',
      isGlobalService: 'true',
    };

    dynamoDBDocClientStub.rejects(new Error('DynamoDB error'));

    const result = await handler(mockEvent);
    // eslint-disable-next-line no-unused-expressions
    expect(result).to.be.null;
  });

  it('should insert child service data successfully', async () => {
    const mockEvent = {
      service_name: 'child_service',
      service_description: 'Child service description',
      service_owner_team: 'Team D',
      service_owner_team_POC: 'POC D',
      committed_sla: '98.0',
      monitoring_frequency: '12',
      region: 'ap-south-1',
      isGlobalService: 'false',
      parent_service_id: '1',
    };

    dynamoDBDocClientStub
      .onFirstCall()
      .resolves({ Items: [] }) // ScanCommand
      .onSecondCall()
      .resolves() // PutCommand for parent service
      .onThirdCall()
      .resolves(); // PutCommand for child service

    const result = await handler(mockEvent);
    expect(result.statusCode).to.equal(200);
    expect(JSON.parse(result.body)).to.deep.equal(mockEvent);
  });

  it('should handle empty event gracefully', async () => {
    const result = await handler({});
    expect(result.statusCode).to.equal(400);
    expect(result.body).to.equal('{"message": "Invalid request parameters"}');
  });

  it('should handle missing service_name gracefully', async () => {
    const mockEvent = {
      service_description: 'Missing service_name',
      service_owner_team: 'Team E',
      service_owner_team_POC: 'POC E',
      committed_sla: '99.8',
      monitoring_frequency: '30',
      region: 'us-west-1',
      isGlobalService: 'true',
    };

    const result = await handler(mockEvent);
    expect(result.statusCode).to.equal(400);
    expect(result.body).to.equal('{"message": "Invalid request parameters"}');
  });

  it('should handle DynamoDB ScanCommand returning null gracefully', async () => {
    const mockEvent = {
      service_name: 'null_scan_service',
      service_description: 'Service with null scan result',
      service_owner_team: 'Team F',
      service_owner_team_POC: 'POC F',
      committed_sla: '99.7',
      monitoring_frequency: '25',
      region: 'eu-west-1',
      isGlobalService: 'false',
    };

    dynamoDBDocClientStub.onFirstCall().resolves(null); // ScanCommand

    const result = await handler(mockEvent);
    expect(result.statusCode).to.equal(200);
    expect(JSON.parse(result.body)).to.deep.equal(mockEvent);
  });

  it('should handle DynamoDB UpdateCommand errors gracefully', async () => {
    const mockEvent = {
      service_name: 'update_error_service',
      service_description: 'Service with update error',
      service_owner_team: 'Team G',
      service_owner_team_POC: 'POC G',
      committed_sla: '99.6',
      monitoring_frequency: '4',
      region: 'ap-northeast-1',
      isGlobalService: 'true',
    };

    dynamoDBDocClientStub
      .onFirstCall()
      .resolves({ Items: [{ service_name: 'update_error_service' }] }) // ScanCommand
      .onSecondCall()
      .rejects(new Error('UpdateCommand error')); // UpdateCommand

    try {
      await handler(mockEvent);
    } catch (error) {
      expect(error.message).to.equal('UpdateCommand error');
    }
  });

  it('should handle DynamoDB PutCommand errors gracefully', async () => {
    const mockEvent = {
      service_name: 'put_error_service',
      service_description: 'Service with put error',
      service_owner_team: 'Team H',
      service_owner_team_POC: 'POC H',
      committed_sla: '99.4',
      monitoring_frequency: '5',
      region: 'sa-east-1',
      isGlobalService: 'false',
    };

    dynamoDBDocClientStub
      .onFirstCall()
      .resolves({ Items: [] }) // ScanCommand
      .onSecondCall()
      .rejects(new Error('PutCommand error')); // PutCommand

    try {
      await handler(mockEvent);
    } catch (error) {
      expect(error.message).to.equal('PutCommand error');
    }
  });

  it('should handle parent_service_id being null gracefully', async () => {
    const mockEvent = {
      service_name: 'null_parent_service',
      service_description: 'Service with null parent_service_id',
      service_owner_team: 'Team I',
      service_owner_team_POC: 'POC I',
      committed_sla: '99.3',
      monitoring_frequency: '7',
      region: 'ca-central-1',
      isGlobalService: 'true',
      parent_service_id: null,
    };

    dynamoDBDocClientStub
      .onFirstCall()
      .resolves({ Items: [] }) // ScanCommand
      .onSecondCall()
      .resolves(); // PutCommand

    const result = await handler(mockEvent);
    expect(result.statusCode).to.equal(200);
    expect(JSON.parse(result.body)).to.deep.equal(mockEvent);
  });

  it('should handle invalid region gracefully', async () => {
    const mockEvent = {
      service_name: 'invalid_region_service',
      service_description: 'Service with invalid region',
      service_owner_team: 'Team J',
      service_owner_team_POC: 'POC J',
      committed_sla: '99.2',
      monitoring_frequency: '15',
      region: '',
      isGlobalService: 'true',
    };

    const result = await handler(mockEvent);
    expect(result.statusCode).to.equal(400);
    expect(result.body).to.equal('{"message": "Invalid request parameters"}');
  });

  it('should handle invalid monitoring_frequency gracefully', async () => {
    const mockEvent = {
      service_name: 'invalid_frequency_service',
      service_description: 'Service with invalid monitoring frequency',
      service_owner_team: 'Team K',
      service_owner_team_POC: 'POC K',
      committed_sla: '99.1',
      monitoring_frequency: '',
      region: 'us-west-1',
      isGlobalService: 'false',
    };

    const result = await handler(mockEvent);
    expect(result.statusCode).to.equal(400);
    expect(result.body).to.equal('{"message": "Invalid request parameters"}');
  });

  it('should handle missing parent_service_id gracefully when inserting child service', async () => {
    const mockEvent = {
      service_name: 'child_service_no_parent',
      service_description: 'Child service without parent_service_id',
      service_owner_team: 'Team L',
      service_owner_team_POC: 'POC L',
      committed_sla: '98.5',
      monitoring_frequency: '20',
      region: 'us-east-1',
      isGlobalService: 'false',
    };

    dynamoDBDocClientStub
      .onFirstCall()
      .resolves({ Items: [] }) // ScanCommand
      .onSecondCall()
      .resolves(); // PutCommand for parent service

    const result = await handler(mockEvent);
    expect(result.statusCode).to.equal(200);
    expect(JSON.parse(result.body)).to.deep.equal(mockEvent);
  });

  it('should handle empty DynamoDB response gracefully', async () => {
    const mockEvent = {
      service_name: 'empty_dynamodb_response',
      service_description: 'Service with empty DynamoDB response',
      service_owner_team: 'Team M',
      service_owner_team_POC: 'POC M',
      committed_sla: '98.0',
      monitoring_frequency: '25',
      region: 'eu-west-2',
      isGlobalService: 'true',
    };

    dynamoDBDocClientStub.onFirstCall().resolves({ Items: [] }); // ScanCommand

    const result = await handler(mockEvent);
    expect(result.statusCode).to.equal(200);
    expect(JSON.parse(result.body)).to.deep.equal(mockEvent);
  });

  it('should handle invalid committed_sla gracefully', async () => {
    const mockEvent = {
      service_name: 'invalid_sla_service',
      service_description: 'Service with invalid committed SLA',
      service_owner_team: 'Team N',
      service_owner_team_POC: 'POC N',
      committed_sla: '',
      monitoring_frequency: '10',
      region: 'us-west-2',
      isGlobalService: 'false',
    };

    const result = await handler(mockEvent);
    expect(result.statusCode).to.equal(400);
    expect(result.body).to.equal('{"message": "Invalid request parameters"}');
  });

  it('should handle invalid isGlobalService value gracefully', async () => {
    const mockEvent = {
      service_name: 'invalid_global_service',
      service_description: 'Service with invalid isGlobalService value',
      service_owner_team: 'Team O',
      service_owner_team_POC: 'POC O',
      committed_sla: '99.0',
      monitoring_frequency: '15',
      region: 'us-east-1',
      isGlobalService: '',
    };

    const result = await handler(mockEvent);
    expect(result.statusCode).to.equal(400);
    expect(result.body).to.equal('{"message": "Invalid request parameters"}');
  });

  it('should handle unexpected errors gracefully', async () => {
    const mockEvent = {
      service_name: 'unexpected_error_service',
      service_description: 'Service with unexpected error',
      service_owner_team: 'Team P',
      service_owner_team_POC: 'POC P',
      committed_sla: '99.9',
      monitoring_frequency: '5',
      region: 'us-west-2',
      isGlobalService: 'true',
    };

    sinon.stub(console, 'error'); // Suppress error logs
    dynamoDBDocClientStub.rejects(new Error('Unexpected error'));

    const result = await handler(mockEvent);
    // eslint-disable-next-line no-unused-expressions
    expect(result).to.be.null;
    sinon.restore();
  });
});
