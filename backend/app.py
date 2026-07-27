from flask import Flask, request, jsonify
from flask_cors import CORS
from google import genai
from dotenv import load_dotenv
import os
import requests
import json

load_dotenv()

app = Flask(__name__)
CORS(app)

client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

READING_LEVELS = {
    1: "very simple English, short sentences, Grade 3 reading level. Avoid all jargon.",
    2: "clear, plain English at roughly a Grade 6 reading level. Keep sentences short.",
    3: "standard English with moderate detail. Avoid unnecessary jargon but allow some technical terms.",
}


# ─── ROUTE 1: Text Simplification ────────────────────────────────────────────
@app.route("/simplify", methods=["POST"])
def simplify():
    data = request.get_json()
    text = data.get("text", "").strip()
    reading_level = int(data.get("reading_level", 1))
    level_desc = READING_LEVELS.get(reading_level, READING_LEVELS[1])

    if not text:
        return jsonify({"error": "No text provided"}), 400

    text = text[:8000]  # cap to avoid token limits

    prompt = f"""You are Mwangaza AI, an accessibility assistant helping elderly Kenyan users
understand complex web content. Your job has two parts:

PART 1 — Simplify the text below using {level_desc}. Keep it warm and friendly.

PART 2 — Extract 3–5 key bullet-point takeaways from the text.

Return ONLY a JSON object (no markdown fences) in this format:
{{
  "result": "<simplified text here>",
  "key_points": ["point 1", "point 2", "point 3"]
}}

Text to simplify:
{text}
"""

    response = client.models.generate_content(
        model="gemini-2.5-flash",
        contents=prompt
    )

    raw = response.text.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
    try:
        parsed = json.loads(raw)
        return jsonify(parsed)
    except Exception:
        return jsonify({"result": response.text, "key_points": []})


# ─── ROUTE 2: Translation ─────────────────────────────────────────────────────
@app.route("/translate", methods=["POST"])
def translate():
    data = request.get_json()
    text = data.get("text", "").strip()
    target_language = data.get("language", "Swahili")

    if not text:
        return jsonify({"error": "No text provided"}), 400

    text = text[:8000]

    prompt = f"""You are Mwangaza AI, a translator helping elderly Kenyan users understand web content.
Translate the following text into {target_language}.
Make the translation natural, accurate, and easy to understand.
Return ONLY the translated text — no preamble, no explanation.

Text to translate:
{text}
"""

    response = client.models.generate_content(
        model="gemini-2.5-flash",
        contents=prompt
    )
    return jsonify({"result": response.text.strip()})


# ─── ROUTE 3: Image Captioning ────────────────────────────────────────────────
@app.route("/caption", methods=["POST"])
def caption():
    data = request.get_json()
    image_url = data.get("image_url", "").strip()

    if not image_url:
        return jsonify({"error": "No image URL provided"}), 400

    try:
        image_response = requests.get(image_url, timeout=6)
        image_bytes = image_response.content
        mime_type = image_response.headers.get("Content-Type", "image/jpeg").split(";")[0]

        if mime_type not in ("image/jpeg", "image/png", "image/gif", "image/webp"):
            return jsonify({"error": f"Unsupported image type: {mime_type}"}), 400

        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=[
                {
                    "parts": [
                        {
                            "inline_data": {
                                "mime_type": mime_type,
                                "data": image_bytes
                            }
                        },
                        {
                            "text": (
                                "Describe this image in one or two simple, friendly sentences "
                                "for an elderly user who cannot see the image. "
                                "Avoid technical language. Be warm and clear."
                            )
                        }
                    ]
                }
            ]
        )
        return jsonify({"result": response.text.strip()})

    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ─── ROUTE 4: Summarise ───────────────────────────────────────────────────────
@app.route("/summarise", methods=["POST"])
def summarise():
    data = request.get_json()
    text = data.get("text", "").strip()

    if not text:
        return jsonify({"error": "No text provided"}), 400

    text = text[:8000]

    prompt = f"""You are Mwangaza AI. Summarise the following web page content in 3-5 short,
friendly sentences that an elderly user can quickly read and understand.
Focus on the most important information only. Avoid jargon.
Return ONLY the summary text — no preamble.

Content:
{text}
"""

    response = client.models.generate_content(
        model="gemini-2.5-flash",
        contents=prompt
    )
    return jsonify({"result": response.text.strip()})


# ─── Health Check ─────────────────────────────────────────────────────────────
@app.route("/", methods=["GET"])
def health():
    return jsonify({"status": "Mwangaza AI backend is running ✓", "version": "3.0"})


if __name__ == "__main__":
    app.run(debug=True, port=5001)
