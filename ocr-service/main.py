from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import pytesseract
from PIL import Image, ImageEnhance, ImageFilter
import io
import re
from pdf2image import convert_from_bytes
import uvicorn

app = FastAPI(title="NalamConnect OCR Service")

# Allow requests from the frontend (Vite dev server usually on 5173 or 3000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def preprocess_image(image: Image.Image) -> Image.Image:
    # Convert to grayscale
    image = image.convert('L')
    # Enhance contrast
    enhancer = ImageEnhance.Contrast(image)
    image = enhancer.enhance(2.0)
    # Apply a slight blur to reduce noise
    image = image.filter(ImageFilter.MedianFilter())
    return image

def extract_aadhaar_data(text: str) -> dict:
    data = {"document_type": "Aadhaar"}
    
    # Simple regex patterns for demonstration
    # Name typically appears after the government header or can be tricky.
    # We will look for DOB and Gender, and assume name is near the top or use simple heuristics.
    
    dob_match = re.search(r'(?:DOB|Date of Birth|YOB).*?(\d{2}/\d{2}/\d{4}|\d{4})', text, re.IGNORECASE)
    if dob_match:
        data["dob"] = dob_match.group(1).replace("/", "-") # Standardize format loosely
        
    gender_match = re.search(r'(MALE|FEMALE)', text, re.IGNORECASE)
    if gender_match:
        data["gender"] = gender_match.group(1).capitalize()
        
    # Extracting Name is complex in generic OCR without coordinates.
    # We'll try to find a capitalized word sequence before DOB.
    # For a robust solution, layout LM or coordinate-based extraction is needed.
    # As a simple fallback for the prototype:
    lines = [line.strip() for line in text.split('\n') if line.strip()]
    for i, line in enumerate(lines):
        if re.search(r'(?:DOB|Date of Birth|YOB)', line, re.IGNORECASE) and i > 0:
            # The line above DOB is often the name
            potential_name = lines[i-1]
            if not re.search(r'Government of India', potential_name, re.IGNORECASE) and len(potential_name) > 3:
                data["name"] = potential_name
            break
            
    # Assuming address is at the bottom or contains Pin code
    address_match = re.search(r'(?:Address|Add)[^\w]*([\s\S]+?\d{6})', text, re.IGNORECASE)
    if address_match:
        data["address"] = address_match.group(1).strip().replace('\n', ', ')
        
    return data

def extract_pan_data(text: str) -> dict:
    data = {"document_type": "PAN"}
    
    pan_match = re.search(r'([A-Z]{5}[0-9]{4}[A-Z]{1})', text)
    if pan_match:
        data["pan_number"] = pan_match.group(1)
        
    lines = [line.strip() for line in text.split('\n') if line.strip()]
    for i, line in enumerate(lines):
        if "INCOME TAX DEPARTMENT" in line.upper() and i + 1 < len(lines):
            # Name usually follows the department name
            data["name"] = lines[i+1]
            break
            
    return data

def extract_income_cert_data(text: str) -> dict:
    data = {"document_type": "Income Certificate"}
    
    income_match = re.search(r'(?:Rs\.|Rupees|₹)\s*([\d,]+)', text, re.IGNORECASE)
    if income_match:
        income_str = income_match.group(1).replace(',', '')
        try:
            data["annual_income"] = int(income_str)
        except ValueError:
            pass
            
    cert_match = re.search(r'(?:Certificate No\.|Cert No\.)\s*([\w/-]+)', text, re.IGNORECASE)
    if cert_match:
        data["certificate_number"] = cert_match.group(1)
        
    return data

def extract_community_cert_data(text: str) -> dict:
    data = {"document_type": "Community Certificate"}
    
    category_match = re.search(r'(?:Caste|Community|Category)\s*(?:is|:|-)?\s*(OBC|SC|ST|MBC|BC|General)', text, re.IGNORECASE)
    if category_match:
        data["category"] = category_match.group(1).upper()
        
    cert_match = re.search(r'(?:Certificate No\.|Cert No\.)\s*([\w/-]+)', text, re.IGNORECASE)
    if cert_match:
        data["certificate_number"] = cert_match.group(1)
        
    return data

def parse_document(text: str) -> dict:
    text_upper = text.upper()
    if "AADHAAR" in text_upper or "UNIQUE IDENTIFICATION AUTHORITY" in text_upper:
        return extract_aadhaar_data(text)
    elif "INCOME TAX DEPARTMENT" in text_upper or "PERMANENT ACCOUNT NUMBER" in text_upper:
        return extract_pan_data(text)
    elif "INCOME CERTIFICATE" in text_upper or "ANNUAL INCOME" in text_upper:
        return extract_income_cert_data(text)
    elif "COMMUNITY CERTIFICATE" in text_upper or "CASTE" in text_upper:
        return extract_community_cert_data(text)
    else:
        return {"document_type": "Unknown", "raw_text": text}

@app.post("/api/documents/upload")
async def upload_document(file: UploadFile = File(...)):
    if not file.content_type in ["image/jpeg", "image/png", "application/pdf"]:
        raise HTTPException(status_code=400, detail="Invalid file type. Please upload a PDF, JPG, or PNG.")

    try:
        contents = await file.read()
        images = []
        
        if file.content_type == "application/pdf":
            try:
                images = convert_from_bytes(contents)
            except Exception as e:
                # If poppler is not installed, this will fail. We should return a clear message.
                raise HTTPException(status_code=500, detail=f"PDF processing failed. Please ensure poppler is installed. Error: {str(e)}")
        else:
            images = [Image.open(io.BytesIO(contents))]

        extracted_text = ""
        for image in images:
            preprocessed_img = preprocess_image(image)
            text = pytesseract.image_to_string(preprocessed_img)
            extracted_text += text + "\n"

        # Optional: Print raw text for debugging
        print("--- EXTRACTED TEXT ---")
        print(extracted_text)
        print("----------------------")

        parsed_data = parse_document(extracted_text)
        
        return parsed_data

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"OCR processing failed: {str(e)}")

@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "OCR Service"}

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
