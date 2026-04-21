import { parsePlan, parsePlanText, parsePlanJson } from '@/lib/parse-plan'

const CREATE_PLAN = `
Terraform will perform the following actions:

  # aws_instance.web_server will be created
  + resource "aws_instance" "web_server" {
      + ami           = "ami-0c55b159cbfafe1f0"
      + instance_type = "t3.micro"
    }

  # aws_s3_bucket.assets will be created
  + resource "aws_s3_bucket" "assets" {
      + bucket = "my-assets"
    }

Plan: 2 to add, 0 to change, 0 to destroy.
`

const DESTROY_PLAN = `
Terraform will perform the following actions:

  # aws_db_instance.production will be destroyed
  - resource "aws_db_instance" "production" {
      - engine = "postgres" -> null
    }

Plan: 0 to add, 0 to change, 1 to destroy.
`

const NO_CHANGES_PLAN = `
No changes. Your infrastructure matches the configuration.
`

const MALFORMED_PLAN = `
This is not a terraform plan at all.
Just random text.
`

describe('parsePlanText', () => {
  it('parses a create-only plan', () => {
    const result = parsePlanText(CREATE_PLAN)
    expect(result.toAdd).toBe(2)
    expect(result.toChange).toBe(0)
    expect(result.toDestroy).toBe(0)
    expect(result.noChanges).toBe(false)
    expect(result.riskLevel).toBe('LOW')
    expect(result.resources).toHaveLength(2)
    expect(result.resources[0].action).toBe('create')
  })

  it('parses a destroy plan with CRITICAL risk for RDS', () => {
    const result = parsePlanText(DESTROY_PLAN)
    expect(result.toDestroy).toBe(1)
    expect(result.riskLevel).toBe('CRITICAL')
    expect(result.resources[0].action).toBe('destroy')
    expect(result.resources[0].address).toBe('aws_db_instance.production')
  })

  it('parses a no-changes plan', () => {
    const result = parsePlanText(NO_CHANGES_PLAN)
    expect(result.noChanges).toBe(true)
    expect(result.riskLevel).toBe('SAFE')
  })

  it('handles malformed input gracefully', () => {
    const result = parsePlanText(MALFORMED_PLAN)
    expect(result.resources).toHaveLength(0)
    expect(result.toAdd).toBe(0)
    expect(result.toChange).toBe(0)
    expect(result.toDestroy).toBe(0)
    expect(result.riskLevel).toBe('SAFE')
  })
})

describe('parsePlan auto-detection', () => {
  it('detects and parses JSON format', () => {
    const jsonPlan = JSON.stringify({
      resource_changes: [
        {
          address: 'aws_instance.web',
          type: 'aws_instance',
          name: 'web',
          change: { actions: ['create'] }
        }
      ]
    })
    const result = parsePlan(jsonPlan)
    expect(result.isJson).toBe(true)
    expect(result.resources).toHaveLength(1)
    expect(result.resources[0].action).toBe('create')
  })

  it('falls back to text parsing for non-JSON input', () => {
    const result = parsePlan(CREATE_PLAN)
    expect(result.isJson).toBe(false)
    expect(result.toAdd).toBe(2)
  })

  it('falls back to text parsing for invalid JSON', () => {
    const result = parsePlan('{invalid json}')
    expect(result.isJson).toBe(false)
  })
})

describe('parsePlanJson', () => {
  it('parses a JSON plan with multiple actions', () => {
    const json = JSON.stringify({
      resource_changes: [
        {
          address: 'aws_instance.web',
          type: 'aws_instance',
          name: 'web',
          change: { actions: ['create'] }
        },
        {
          address: 'aws_s3_bucket.old',
          type: 'aws_s3_bucket',
          name: 'old',
          change: { actions: ['delete'] }
        },
        {
          address: 'aws_iam_role.unchanged',
          type: 'aws_iam_role',
          name: 'unchanged',
          change: { actions: ['no-op'] }
        }
      ]
    })
    const result = parsePlanJson(json)
    // no-op is excluded
    expect(result.resources).toHaveLength(2)
    expect(result.toAdd).toBe(1)
    expect(result.toDestroy).toBe(1)
    // s3 bucket destroy is CRITICAL
    expect(result.riskLevel).toBe('CRITICAL')
  })

  it('returns SAFE for empty resource_changes', () => {
    const json = JSON.stringify({ resource_changes: [] })
    const result = parsePlanJson(json)
    expect(result.riskLevel).toBe('SAFE')
    expect(result.noChanges).toBe(true)
  })
})
