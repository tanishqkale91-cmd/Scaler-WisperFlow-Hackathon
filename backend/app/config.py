import os
from dotenv import load_dotenv

load_dotenv()

SARVAM_API_KEY = os.getenv("SARVAM_API_KEY")

APP_NAME = "BHASHINI Negotiation Engine"



DEMO_MODE = not bool(SARVAM_API_KEY)