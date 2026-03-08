# CamLand multi-region deployment
# Local DC (Cameroon) + Google Cloud (backup/DR)
# Requires: terraform, GCP project, local DC provider

terraform {
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.0"
    }
  }
  backend "gcs" {
    bucket = "camland-terraform-state"
    prefix = "terraform/state"
  }
}

variable "project_id" {
  type    = string
  default = "camland-prod"
}

variable "region_gcp" {
  type    = string
  default = "europe-west1"
}

variable "region_local" {
  type    = string
  default = "cm-yaounde"
}

# Google Cloud - secondary/DR region
provider "google" {
  project = var.project_id
  region  = var.region_gcp
}

# GCP Cloud SQL (PostgreSQL + PostGIS) - DR replica
resource "google_sql_database_instance" "camland_db_dr" {
  name             = "camland-db-dr"
  database_version = "POSTGRES_15"
  region           = var.region_gcp

  settings {
    tier = "db-f1-micro"
    ip_configuration {
      ipv4_enabled    = false
      private_network = "default"
    }
    backup_configuration {
      enabled                        = true
      start_time                     = "03:00"
      point_in_time_recovery_enabled = true
    }
  }
}

# GCP Redis (Memorystore) - cache for API
resource "google_redis_instance" "camland_redis" {
  name           = "camland-redis"
  memory_size_gb = 1
  region         = var.region_gcp
  redis_version  = "REDIS_7_0"
}

# GKE cluster for CamLand API (optional - can use GCE or Cloud Run)
# Primary runs in local DC; GCP is DR/failover
resource "google_container_cluster" "camland_dr" {
  name     = "camland-dr"
  location = var.region_gcp

  initial_node_count = 1
  node_config {
    machine_type = "e2-small"
    oauth_scopes = [
      "https://www.googleapis.com/auth/cloud-platform"
    ]
  }
}

output "gcp_db_connection" {
  value     = google_sql_database_instance.camland_db_dr.connection_name
  sensitive = true
}

output "redis_host" {
  value = google_redis_instance.camland_redis.host
}
