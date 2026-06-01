from rapidfuzz import fuzz
import uuid

def cluster_tru_items(items: list, threshold: float = 75.0) -> list:
    """
    Groups a list of TRU dictionaries into clusters based on name similarity.
    Returns a list of clusters. Each cluster has an ID, a representative name, and a list of items.
    """
    clusters = []
    
    for item in items:
        matched = False
        item_name = item.get('name', '')
        
        # Try to find a matching cluster
        for cluster in clusters:
            # We compare against the representative name of the cluster
            score = fuzz.token_sort_ratio(item_name.lower(), cluster['representative_name'].lower())
            if score >= threshold:
                cluster['items'].append(item)
                matched = True
                break
                
        if not matched:
            # Create a new cluster
            clusters.append({
                'id': str(uuid.uuid4()),
                'representative_name': item_name,
                'items': [item],
                'type': item.get('type')
            })
            
    # Filter out single-item clusters to only return duplicates, if needed.
    # But for an "Анализ дубликатов" page, we might only want clusters with > 1 item.
    duplicate_clusters = [c for c in clusters if len(c['items']) > 1]
    
    return duplicate_clusters
