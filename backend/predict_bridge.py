#!/usr/bin/env python3
"""
Government Scheme Recommendation ML Bridge
Uses rule-based scoring + ML-inspired confidence scores to match users with schemes.
"""

import json
import sys
import os
import math

def load_schemes():
    """Load schemes from JSON dataset."""
    script_dir = os.path.dirname(os.path.abspath(__file__))
    dataset_path = os.path.join(script_dir, 'schemes_dataset.json')
    with open(dataset_path, 'r', encoding='utf-8') as f:
        return json.load(f)

def calculate_age_score(user_age, scheme_age_min, scheme_age_max):
    """Calculate age eligibility score (0 or 1)."""
    return 1.0 if scheme_age_min <= user_age <= scheme_age_max else 0.0

def calculate_gender_score(user_gender, scheme_genders):
    """Gender match score."""
    if "Any" in scheme_genders or user_gender in scheme_genders:
        return 1.0
    return 0.0

def calculate_income_score(user_income, scheme_income_max):
    """Income eligibility score with gradient."""
    if user_income <= scheme_income_max:
        # Give higher score if well within limit
        ratio = user_income / scheme_income_max if scheme_income_max > 0 else 1
        return 1.0 - (ratio * 0.2)  # Slightly higher score for lower income
    return 0.0

def calculate_education_score(user_education, scheme_educations):
    """Education match score."""
    if "Any" in scheme_educations:
        return 1.0
    
    education_levels = {
        "Illiterate": 0, "Primary": 1, "Secondary": 2,
        "Higher Secondary": 3, "Graduate": 4, "Post-Graduate": 5,
        "Doctoral": 6, "Diploma": 3, "Technical": 3
    }
    
    user_level = education_levels.get(user_education, 0)
    scheme_levels = [education_levels.get(e, 0) for e in scheme_educations]
    
    if user_level in scheme_levels:
        return 1.0
    elif any(user_level >= sl for sl in scheme_levels):
        return 0.8
    return 0.0

def calculate_occupation_score(user_occupation, scheme_occupations):
    """Occupation match score."""
    if "Any" in scheme_occupations or user_occupation in scheme_occupations:
        return 1.0
    
    # Partial matches
    occupation_groups = {
        "Farmer": ["Farmer", "Agricultural Worker"],
        "Labourer": ["Labourer", "Construction Worker", "Domestic Worker"],
        "Self-Employed": ["Self-Employed", "Business Owner", "Street Vendor", "Artisan", "Craftsman"],
        "Student": ["Student"],
        "Unemployed": ["Unemployed"],
        "Government Employee": ["Government Employee"],
        "Private Employee": ["Private Employee"]
    }
    
    for group, members in occupation_groups.items():
        if user_occupation in members and any(s in members for s in scheme_occupations):
            return 0.7
    
    return 0.0

def calculate_category_score(user_category, scheme_categories):
    """Social category match score."""
    if user_category in scheme_categories:
        if user_category in ["SC", "ST", "OBC"]:
            return 1.2  # Bonus for reserved category
        return 1.0
    return 0.0

def calculate_location_score(user_location, scheme_locations):
    """Location match score."""
    if user_location in scheme_locations:
        return 1.0
    # Urban and semi-urban overlap
    if user_location == "Semi-Urban" and ("Urban" in scheme_locations or "Rural" in scheme_locations):
        return 0.7
    return 0.0

def sigmoid(x):
    """Sigmoid activation for normalizing."""
    return 1 / (1 + math.exp(-x))

def calculate_match_score(user_data, scheme):
    """Calculate overall match score for a scheme."""
    eligibility = scheme["eligibility"]
    
    weights = {
        "age": 0.20,
        "gender": 0.15,
        "income": 0.20,
        "education": 0.10,
        "occupation": 0.15,
        "category": 0.10,
        "location": 0.10
    }
    
    scores = {
        "age": calculate_age_score(user_data["age"], eligibility["age_min"], eligibility["age_max"]),
        "gender": calculate_gender_score(user_data["gender"], eligibility["gender"]),
        "income": calculate_income_score(user_data["income"], eligibility.get("income_max", 999999)),
        "education": calculate_education_score(user_data["education"], eligibility["education"]),
        "occupation": calculate_occupation_score(user_data["occupation"], eligibility["occupation"]),
        "category": calculate_category_score(user_data["category"], eligibility["category"]),
        "location": calculate_location_score(user_data["location"], eligibility["location"])
    }
    
    # Hard filters: age and gender must match
    if scores["age"] == 0.0 or scores["gender"] == 0.0:
        return None
    
    # Weighted sum
    raw_score = sum(scores[k] * weights[k] for k in scores)
    
    # Apply sigmoid-like transformation for confidence percentage
    confidence = min(99, max(30, round(raw_score * 110)))
    
    return {
        "scheme_id": scheme["id"],
        "confidence": confidence,
        "scores": scores,
        "raw_score": raw_score
    }

def recommend_schemes(user_data):
    """Main recommendation function."""
    schemes = load_schemes()
    recommendations = []
    
    for scheme in schemes:
        result = calculate_match_score(user_data, scheme)
        if result and result["confidence"] >= 40:
            scheme_detail = {
                "id": scheme["id"],
                "name": scheme["name"],
                "ministry": scheme["ministry"],
                "category": scheme["category"],
                "description": scheme["description"],
                "benefits": scheme["benefits"],
                "documents_required": scheme["documents_required"],
                "how_to_apply": scheme["how_to_apply"],
                "official_website": scheme["official_website"],
                "tags": scheme["tags"],
                "confidence": result["confidence"],
                "match_details": {
                    "age_match": result["scores"]["age"] > 0,
                    "gender_match": result["scores"]["gender"] > 0,
                    "income_match": result["scores"]["income"] > 0,
                    "category_match": result["scores"]["category"] > 0,
                    "location_match": result["scores"]["location"] > 0
                }
            }
            recommendations.append(scheme_detail)
    
    # Sort by confidence descending
    recommendations.sort(key=lambda x: x["confidence"], reverse=True)
    
    return recommendations

def main():
    """Entry point: reads JSON from stdin, writes JSON to stdout."""
    try:
        input_data = sys.stdin.read()
        user_data = json.loads(input_data)
        
        # Validate required fields
        required_fields = ["age", "gender", "income", "education", "occupation", "category", "location"]
        for field in required_fields:
            if field not in user_data:
                raise ValueError(f"Missing required field: {field}")
        
        # Convert types
        user_data["age"] = int(user_data["age"])
        user_data["income"] = float(user_data["income"])
        
        recommendations = recommend_schemes(user_data)
        
        output = {
            "success": True,
            "count": len(recommendations),
            "recommendations": recommendations
        }
        
        print(json.dumps(output))
        
    except Exception as e:
        error_output = {
            "success": False,
            "error": str(e),
            "recommendations": []
        }
        print(json.dumps(error_output))
        sys.exit(0)

if __name__ == "__main__":
    main()
