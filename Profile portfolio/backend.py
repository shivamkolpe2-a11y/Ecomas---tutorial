# 1. Create virtual environment
python -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate

# 2. Install packages
pip install -r requirements.txt

# 3. Set up environment
cp .env.python.example .env

# 4. Start server
python app.py
# → http://localhost:8000
# → http://localhost:8000/api/docs  (Swagger UI)