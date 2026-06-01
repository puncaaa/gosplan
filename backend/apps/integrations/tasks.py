from celery import shared_task
from .services import ExcelImportService
import os

@shared_task
def import_projects_from_excel_task(file_path, company_id, user_id):
    service = ExcelImportService()
    results = service.process_project_upload(file_path, company_id, user_id)
    
    # Clean up temp file
    if os.path.exists(file_path):
        os.remove(file_path)
    
    return results
