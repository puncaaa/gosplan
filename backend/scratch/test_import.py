import os
import sys

# Add backend to path
sys.path.append('/Users/alenpak/Desktop/sk_project/backend')

try:
    from apps.validation.service import ProjectValidationService
    print("Successfully imported ProjectValidationService")
except ImportError as e:
    print(f"Import failed: {e}")
except Exception as e:
    print(f"An error occurred: {e}")
