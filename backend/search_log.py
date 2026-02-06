
file_path = r"C:\Users\epj33\.openclaw\agents\main\sessions\79ab59a1-483d-45b4-9037-54ac4ff0d683.jsonl"
search_terms = ["privateKey", "0x9a5a6185b742cd3c7c07899edb45d90ddd008aea"]

try:
    with open(file_path, 'r', encoding='utf-8') as f:
        for i, line in enumerate(f):
            for term in search_terms:
                if term in line:
                    print(f"Line {i+1}: {line.strip()}")
except Exception as e:
    print(f"Error reading file: {e}")
