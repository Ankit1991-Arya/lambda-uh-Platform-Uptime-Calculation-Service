/* eslint-disable no-console */
import { CloudWatchClient, GetMetricDataCommand } from '@aws-sdk/client-cloudwatch';
import { SSMClient, GetParameterCommand } from '@aws-sdk/client-ssm';
import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';

const REGION = 'us-west-2'; // Replace with your region

const client = new CloudWatchClient({ region: REGION });
const ssm = new SSMClient({ region: REGION });
const sqsClient = new SQSClient({ region: REGION });

exports.handler = async () => {
  try {
    const ssmParams = {
      Name: '/uptime/lambda/config',
      WithDecryption: true,
    };
    const command = new GetParameterCommand(ssmParams);
    const ssmData = await ssm.send(command);
    const ssmValues = JSON.parse(ssmData.Parameter.Value);
    console.log('SSM Values:', ssmValues);
    const params = {
      StartTime: new Date(Date.now() - 10 * 60 * 1000), // 10 minutes ago
      EndTime: new Date(),
      MetricDataQueries: [
        {
          Id: 'failureEvents',
          MetricStat: {
            Metric: {
              Namespace: ssmValues.namespace,
              MetricName: ssmValues.metric_details,
              Dimensions: [
                {
                  Name: ssmValues.dimension_key,
                  Value: ssmValues.dimension_value,
                },
              ],
            },
            Period: 60, // 1 minute intervals
            Stat: 'Sum',
          },
          ReturnData: true,
        },
      ],
    };

    const getMeticcommand = new GetMetricDataCommand(params);
    const data = await client.send(getMeticcommand);
    console.log('Metrics:', JSON.stringify(data.MetricDataResults));
    const failureData = data.MetricDataResults?.[0].Timestamps?.length ? 0 : 1;
    const queueData = {
      service_name: ssmValues.service_name,
      status: failureData,
      timestamp: +new Date(),
    };
    const sqsParams = {
      QueueUrl: 'https://sqs.us-west-2.amazonaws.com/300101013673/uptime-source-queue',
      MessageBody: JSON.stringify(queueData),
    };

    const sqsCommand = new SendMessageCommand(sqsParams);
    const sqsResponse = await sqsClient.send(sqsCommand);
    console.log('SQS Response:', sqsResponse);

    return data.MetricDataResults;
  } catch (err) {
    console.error('Error fetching metrics:', err);
    throw err;
  }
};
