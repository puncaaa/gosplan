import pandas as pd
from apps.projects.models import Project, ProjectType
from django.db import transaction

class ExcelImportService:
    @staticmethod
    @transaction.atomic
    def process_project_upload(file_path, company_id, user_id):
        df = pd.read_excel(file_path)
        
        # Validation Pipeline
        results = {
            'success_count': 0,
            'errors': []
        }

        for index, row in df.iterrows():
            try:
                # Basic mapping
                Project.objects.create(
                    unique_code=row['Code'],
                    title=row['Title'],
                    short_description=row.get('Description', ''),
                    subsidiary_id=company_id,
                    total_budget=row.get('Budget', 0),
                    start_date=row.get('StartDate'),
                    planned_finish_date=row.get('FinishDate'),
                    created_by_id=user_id
                )
                results['success_count'] += 1
            except Exception as e:
                results['errors'].append(f"Row {index}: {str(e)}")
        
        return results
