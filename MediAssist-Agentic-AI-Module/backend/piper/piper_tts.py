#!/usr/bin/env python3
"""
Piper TTS Service with Multi-Language Support
Supports: English, Hindi, Marathi
"""

import os
import shutil
import subprocess
import json
import logging
import tempfile
from pathlib import Path
from typing import Optional, List, Dict
from dataclasses import dataclass
from enum import Enum

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class LanguageCode(Enum):
    """Supported languages and their Piper voice codes"""
    ENGLISH = "en_US-lessac-medium"
    HINDI = "hi_IN-isha-medium"
    MARATHI = "mr_IN-ira-medium"


@dataclass
class TTSConfig:
    """Configuration for TTS generation"""
    language: str = "en"  # en, hi, mr
    text: str = ""
    output_path: Optional[str] = None


class PiperTTS:
    """Piper Text-to-Speech Engine with Multi-Language Support"""
    
    def __init__(self, piper_binary: Optional[str] = None, models_dir: Optional[str] = None):
        """
        Initialize Piper TTS engine
        
        Args:
            piper_binary: Path to piper executable
            models_dir: Directory containing Piper models
        """
        self.piper_binary = piper_binary or self._find_piper_binary()
        self.models_dir = Path(models_dir or os.path.join(os.path.dirname(__file__)))
        
        # Verify piper is available
        if not self.piper_binary or not os.path.exists(self.piper_binary):
            logger.warning("Piper binary not found. Some TTS features may be unavailable.")
        
        # Initialize model paths
        self.model_paths = {
            "en": self.models_dir / "en_US-lessac-medium" / "en_US-lessac-medium.onnx",
            "hi": self.models_dir / "hi_IN-isha-medium" / "hi_IN-isha-medium.onnx",
            "mr": self.models_dir / "mr_IN-ira-medium" / "mr_IN-ira-medium.onnx"
        }
        
        self._verify_models()
    
    def _find_piper_binary(self) -> Optional[str]:
        """Find Piper binary in common locations"""
        env_binary = os.getenv("PIPER_EXECUTABLE", "").strip()
        if env_binary and Path(env_binary).is_file():
            return env_binary

        path_binary = shutil.which("piper.exe") or shutil.which("piper")
        if path_binary:
            return path_binary

        common_paths = [
            Path("C:/Users/rajhi/Downloads/piper_windows_amd64/piper/piper.exe"),
            Path("C:/Program Files/Piper/piper.exe"),
            Path("/usr/bin/piper"),
            Path("/usr/local/bin/piper"),
        ]

        for path in common_paths:
            if path.is_file():
                return str(path)

        return None
    
    def _verify_models(self):
        """Verify that language models are available"""
        logger.info("Checking Piper language models...")
        
        for lang, model_path in self.model_paths.items():
            if not model_path.exists():
                logger.warning(f"Model for {lang} not found at {model_path}")
            else:
                logger.info(f"Model for {lang} found at {model_path}")
    
    def text_to_speech(self, text: str, language: str = "en", output_file: Optional[str] = None) -> Optional[bytes]:
        """
        Convert text to speech using Piper
        
        Args:
            text: Text to convert to speech
            language: Language code (en, hi, mr)
            output_file: Optional output file path
        
        Returns:
            Audio bytes or path to audio file
        """
        if not text or not text.strip():
            logger.warning("Empty text provided for TTS")
            return None
        
        # Validate language
        if language not in self.model_paths:
            logger.warning(f"Unsupported language: {language}. Defaulting to English")
            language = "en"
        
        # Get model path
        model_path = self.model_paths[language]
        
        # If piper is not available, return a fallback message
        if not self.piper_binary or not os.path.exists(self.piper_binary):
            logger.info(f"TTS requested for: {text[:50]}... (Language: {language})")
            return self._fallback_response(language)
        
        try:
            # Prepare output file
            if output_file is None:
                temp_dir = Path(tempfile.gettempdir())
                output_file = str(temp_dir / f"speech_{language}_{abs(hash(text))}.wav")
            
            # Build Piper command
            cmd = [
                self.piper_binary,
                "--model", str(model_path),
                "--output-file", output_file
            ]
            
            # Run Piper
            logger.info(f"Running TTS: {' '.join(cmd)}")
            process = subprocess.Popen(
                cmd,
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                cwd=str(Path(self.piper_binary).parent)
            )
            
            stdout, stderr = process.communicate(input=text)
            
            if process.returncode != 0:
                logger.error(f"Piper error: {stderr}")
                return None
            
            # Read and return audio file
            if os.path.exists(output_file):
                with open(output_file, 'rb') as f:
                    audio_data = f.read()
                logger.info(f"Generated audio file: {output_file}")
                return audio_data
            
        except Exception as e:
            logger.error(f"Error in text_to_speech: {str(e)}")
            return None
        
        return None
    
    def text_to_speech_file(self, text: str, language: str = "en", output_file: str = "") -> str:
        """
        Convert text to speech and save to file
        
        Args:
            text: Text to convert
            language: Language code
            output_file: Path to save audio file
        
        Returns:
            Path to generated audio file
        """
        if not output_file:
            output_file = f"speech_{language}_{abs(hash(text))}.wav"
        
        audio_data = self.text_to_speech(text, language, output_file)
        if audio_data:
            return output_file
        return ""
    
    def get_supported_languages(self) -> Dict[str, str]:
        """Get list of supported languages"""
        return {
            "en": "English",
            "hi": "हिंदी (Hindi)",
            "mr": "मराठी (Marathi)"
        }
    
    def _fallback_response(self, language: str) -> bytes:
        """Return a fallback response when Piper is not available"""
        fallback_messages = {
            "en": "Text-to-speech is currently unavailable. Piper engine not found.".encode("utf-8"),
            "hi": "टेक्स्ट-टू-स्पीच वर्तमान में उपलब्ध नहीं है।".encode("utf-8"),
            "mr": "पाठ-टू-व्यायाम सध्या उपलब्ध नाही.".encode("utf-8")
        }
        return fallback_messages.get(language, fallback_messages["en"])


def initialize_piper(piper_binary: Optional[str] = None, models_dir: Optional[str] = None) -> PiperTTS:
    """
    Factory function to initialize Piper TTS
    
    Args:
        piper_binary: Path to piper executable
        models_dir: Directory containing models
    
    Returns:
        Initialized PiperTTS instance
    """
    return PiperTTS(piper_binary, models_dir)


# Example usage
if __name__ == "__main__":
    # Initialize Piper
    piper = initialize_piper()
    
    # Test with different languages
    test_texts = {
        "en": "Hello, how are you?",
        "hi": "नमस्ते, आप कैसे हैं?",
        "mr": "नमस्कार, आपण कसे आहात?"
    }
    
    print("Supported Languages:")
    for code, name in piper.get_supported_languages().items():
        print(f"  {code}: {name}")
    
    print("\nGenerating speech samples...")
    for lang, text in test_texts.items():
        output_file = piper.text_to_speech_file(text, lang)
        if output_file:
            print(f"✓ {lang}: Generated {output_file}")
        else:
            print(f"✗ {lang}: Failed to generate speech")
