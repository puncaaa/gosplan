# Gosplan Enterprise Platform

Investment Portfolio Governance System for State Holding Companies.

## Features

- **Project Lifecycle Management**: CP_1 to CP_40 phase tracking.
- **Financial Governance**: CAPEX/OPEX budgeting and variance analysis.
- **Staffing/FOT**: Headcount and cost tracking.
- **Enterprise RBAC**: Role-based access control (Initiator, Approver, Admin).
- **Audit Logging**: Comprehensive data change tracking.
- **Excel Engine**: Bulk import/export via Celery/Pandas.

## Tech Stack

- **Backend**: Django 5.x, DRF, PostgreSQL, Redis, Celery.
- **Frontend**: Bootstrap 5, HTMX, Chart.js.
- **DevOps**: Docker, Nginx, Gunicorn.

## Setup

1. Copy `.env.example` to `.env`.
2. Run `docker-compose up --build`.
3. Run migrations: `docker-compose exec web python manage.py migrate`.
4. Create superuser: `docker-compose exec web python manage.py createsuperuser`.

## API Documentation

- Swagger UI: `http://localhost:8000/api/docs/`
- Redoc: `http://localhost:8000/api/redoc/`
