export interface ExamplePlan {
  id: string
  label: string
  description: string
  riskLevel: 'SAFE' | 'WARNING' | 'CRITICAL'
  planText: string
}

export const EXAMPLE_PLANS: ExamplePlan[] = [
  {
    id: 'safe-ec2-s3',
    label: 'Safe: EC2 + S3',
    description: 'Creates a new EC2 instance and S3 bucket',
    riskLevel: 'SAFE',
    planText: `
Terraform used the selected providers to generate the following execution plan.
Resource actions are indicated with the following symbols:
  + create

Terraform will perform the following actions:

  # aws_instance.web_server will be created
  + resource "aws_instance" "web_server" {
      + ami                          = "ami-0c55b159cbfafe1f0"
      + instance_type                = "t3.micro"
      + key_name                     = "my-key-pair"
      + tags                         = {
          + "Environment" = "production"
          + "Name"        = "web-server"
          + "Team"        = "platform"
        }
      + vpc_security_group_ids       = (known after apply)
      + subnet_id                    = "subnet-0a1b2c3d4e5f"
      + associate_public_ip_address  = true
    }

  # aws_s3_bucket.app_assets will be created
  + resource "aws_s3_bucket" "app_assets" {
      + bucket        = "my-app-assets-prod-2024"
      + force_destroy = false
      + tags          = {
          + "Environment" = "production"
          + "Name"        = "app-assets"
        }
    }

  # aws_s3_bucket_versioning.app_assets will be created
  + resource "aws_s3_bucket_versioning" "app_assets" {
      + bucket = (known after apply)
      + versioning_configuration {
          + status = "Enabled"
        }
    }

Plan: 3 to add, 0 to change, 0 to destroy.

Note: You didn't use the -out option to save this plan, so Terraform can't guarantee to take exactly these actions if you run "terraform apply" now.
`.trim(),
  },
  {
    id: 'warning-security-group',
    label: 'Warning: Open SSH',
    description: 'Adds 0.0.0.0/0 ingress on port 22 to a security group',
    riskLevel: 'WARNING',
    planText: `
Terraform used the selected providers to generate the following execution plan.
Resource actions are indicated with the following symbols:
  ~ update in-place

Terraform will perform the following actions:

  # aws_security_group.bastion will be updated in-place
  ~ resource "aws_security_group" "bastion" {
        id                     = "sg-0a1b2c3d4e5f6789"
        name                   = "bastion-sg"
      ~ ingress                = [
          + {
              + cidr_blocks      = ["0.0.0.0/0"]
              + description      = "SSH from anywhere"
              + from_port        = 22
              + ipv6_cidr_blocks = []
              + prefix_list_ids  = []
              + protocol         = "tcp"
              + security_groups  = []
              + self             = false
              + to_port          = 22
            },
          # (1 unchanged element hidden)
        ]
        tags                   = {
            "Environment" = "production"
            "Name"        = "bastion-sg"
        }
    }

Plan: 0 to add, 1 to change, 0 to destroy.

Note: You didn't use the -out option to save this plan, so Terraform can't guarantee to take exactly these actions if you run "terraform apply" now.
`.trim(),
  },
  {
    id: 'critical-rds-destroy',
    label: 'CRITICAL: RDS Destroy',
    description: 'Destroys the production RDS database — no snapshot',
    riskLevel: 'CRITICAL',
    planText: `
Terraform used the selected providers to generate the following execution plan.
Resource actions are indicated with the following symbols:
  - destroy

Terraform will perform the following actions:

  # aws_db_instance.production will be destroyed
  - resource "aws_db_instance" "production" {
      - allocated_storage                     = 100 -> null
      - auto_minor_version_upgrade            = true -> null
      - availability_zone                     = "us-east-1a" -> null
      - backup_retention_period               = 7 -> null
      - db_name                               = "appdb" -> null
      - deletion_protection                   = false -> null
      - engine                                = "postgres" -> null
      - engine_version                        = "15.4" -> null
      - id                                    = "production-db-instance" -> null
      - identifier                            = "production-db-instance" -> null
      - instance_class                        = "db.r6g.xlarge" -> null
      - multi_az                              = true -> null
      - port                                  = 5432 -> null
      - publicly_accessible                   = false -> null
      - skip_final_snapshot                   = true -> null
      - storage_encrypted                     = true -> null
      - storage_type                          = "gp3" -> null
      - tags                                  = {
          - "Environment" = "production"
          - "Name"        = "production-db"
          - "Team"        = "backend"
        } -> null
      - username                              = "dbadmin" -> null
      - vpc_security_group_ids                = [
          - "sg-0a1b2c3d4e5f6789",
        ] -> null
    }

Plan: 0 to add, 0 to change, 1 to destroy.

Warning: This plan includes a destructive action that cannot be undone.
The database "production-db-instance" will be permanently deleted.
skip_final_snapshot = true means NO BACKUP will be created before deletion.

Note: You didn't use the -out option to save this plan, so Terraform can't guarantee to take exactly these actions if you run "terraform apply" now.
`.trim(),
  },
]
