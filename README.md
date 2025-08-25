# Uptime Calculation Service

## Overview

- It will fetch the uptime and downtime of the services based on region, service id and date filters.

## Prerequisites

- Node.js (version 18.x or later)
- AWS CLI
- Terraform

## Installation

1. Clone the repository:
    ```bash
    git clone https://github.com/inContact/lambda-uh-Platform-Uptime-Calculation-Service.git
    cd lambda-uh-Platform-Uptime-Calculation-Service
    ```

2. Install dependencies:
    ```bash
    npm install
    ```

## Configuration

1. Set up AWS credentials:
    ```bash
    aws configure
    ```

2. Update the aws key and secret along with region with your AWS account details.

## Eslint and Prettier configuration

1. Navigate to the VScode extensions and search for ``` eslint and prettier - code formatter ``` and install the plugins

2. Select ```File -> Preferences -> Settings (Ctrl + comma) and search form formatter```

3. Set ```Prettier-code formatter``` as Default formatter.

4. Reload the window or quit and open VScode

5. If its still not working on the bottom of the VScode you can see the weather prettier is enabled and in the {} section make sure to use prettier option

## Husky with Lint-staged for git pre commit

1. To install husky, add ```npx husky-init``` this will create a ```.husky/pre-commit``` file 
2. In the pre-commit file remove ```npm test``` and add ```npm run precommit```
3. It will works when we are commit a files with any linting issues. once resolved the issue 


## Run Test

1. To run test cases:
    ```bash
    npm run test
    ```
2. To run a particular file
    ```bash
    mocha ./test/**/serviceLatest/index.test.js
    ```

