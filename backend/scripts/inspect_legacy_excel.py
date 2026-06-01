import openpyxl
import os

def inspect_excel():
    path = "/app/legacy_data.xlsx"

    if not os.path.exists(path):
        print(f"File not found at {path}")
        return

    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    print(f"Sheets: {wb.sheetnames}")
    
    target_sheets = [" Разрез по компаниям", "Внедрение ИС", "Сопровождение ИС", "Штатка (печ)", "Расчет ФОТ", "Анализ ИС"]
    
    for sheet_name in target_sheets:
        if sheet_name in wb.sheetnames:
            sheet = wb[sheet_name]
            print(f"\n--- {sheet_name} ---")
            # Get first 5 rows
            for i, row in enumerate(sheet.iter_rows(min_row=1, max_row=5, values_only=True)):
                print(f"Row {i+1}: {row}")

        else:
            print(f"\n[MISSING] {sheet_name}")

if __name__ == "__main__":
    inspect_excel()
