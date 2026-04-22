/**
 * Global Audio Manager
 * Ensures only one audio element plays at a time and properly cleans up resources.
 * This fixes the issue where TTS audio plays after component navigation on macOS.
 */

class GlobalAudioManager {
  constructor() {
    this.currentAudio = null;
    this.currentUrl = null;
    this.audioContext = null;
    this.isMacOS = this.detectMacOS();
  }

  detectMacOS() {
    if (typeof navigator === "undefined") return false;
    return /Mac|iPhone|iPad|iPod/.test(navigator.platform);
  }

  /**
   * Initialize audio context for macOS compatibility
   */
  initializeAudioContext() {
    if (this.audioContext) return;
    
    try {
      if (typeof window !== "undefined" && typeof window.AudioContext !== "undefined") {
        this.audioContext = new window.AudioContext();
        // Resume context if suspended (common on macOS)
        if (this.audioContext.state === "suspended") {
          this.audioContext.resume().catch((error) => {
            console.warn("Failed to resume audio context:", error);
          });
        }
      }
    } catch (error) {
      console.warn("Failed to initialize audio context:", error);
    }
  }

  /**
   * Stop any currently playing audio and clean up resources
   */
  stopAudio() {
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.src = "";
        // Force unload to prevent playback queuing
        this.currentAudio.load();
        this.currentAudio = null;
      } catch (error) {
        console.error("Error stopping audio:", error);
        this.currentAudio = null;
      }
    }

    if (this.currentUrl) {
      try {
        URL.revokeObjectURL(this.currentUrl);
        this.currentUrl = null;
      } catch (error) {
        console.error("Error revoking URL:", error);
        this.currentUrl = null;
        this.currentAudio = null;
      }
    }
  }

  /**
   * Play an audio blob
   * Automatically stops any previously playing audio first
   */
  playBlob(audioBlob) {
    return new Promise((resolve, reject) => {
      try {
        // Initialize audio context for macOS
        this.initializeAudioContext();

        // Stop any currently playing audio
        this.stopAudio();

        // Create audio URL and element
        const audioUrl = URL.createObjectURL(audioBlob);
        const audio = new Audio();

        // Store references
        this.currentAudio = audio;
        this.currentUrl = audioUrl;

        // Handle events
        audio.onended = () => {
          this.stopAudio();
          resolve();
        };

        audio.onerror = (error) => {
          const errorMessage = `Audio playback error: ${error}`;
          console.error(errorMessage);
          this.stopAudio();
          reject(new Error(errorMessage));
        };

        // Handle pause to cancel immediately
        audio.onpause = () => {
          // If explicitly paused (not just paused before play), stop
          if (audio === this.currentAudio && audio.src && audio.currentTime === 0) {
            this.stopAudio();
          }
        };

        // Set source and prepare for playback
        audio.src = audioUrl;
        
        // On macOS, add a small delay to ensure audio context is ready
        if (this.isMacOS) {
          setTimeout(() => {
            if (audio === this.currentAudio) {
              this.attemptAudioPlayback(audio, reject);
            }
          }, 50);
        } else {
          this.attemptAudioPlayback(audio, reject);
        }
      } catch (error) {
        console.error("Error in playBlob:", error);
        this.stopAudio();
        reject(error);
      }
    });
  }

  /**
   * Attempt to play audio with error handling
   */
  attemptAudioPlayback(audio, reject) {
    try {
      const playPromise = audio.play();
      
      if (playPromise && typeof playPromise.then === "function") {
        playPromise.catch((playError) => {
          const message = playError?.message || String(playError);
          
          // Handle NotAllowedError or NotSupportedError gracefully
          if (message.includes("NotAllowedError") || message.includes("NotSupportedError")) {
            console.warn("Audio playback not allowed or not supported:", message);
            // Still resolve to prevent breaking the flow
            reject(playError);
          } else {
            console.error("Audio play() error:", message);
            this.stopAudio();
            reject(playError);
          }
        });
      }
    } catch (error) {
      console.error("Error attempting audio playback:", error);
      this.stopAudio();
      reject(error);
    }
  }

  /**
   * Check if audio is currently playing
   */
  isPlaying() {
    return this.currentAudio && !this.currentAudio.paused;
  }

  /**
   * Get platform information for debugging
   */
  getPlatformInfo() {
    return {
      isMacOS: this.isMacOS,
      hasAudioContext: !!this.audioContext,
      isPlaying: this.isPlaying(),
    };
  }
}

// Export singleton instance
export const globalAudioManager = new GlobalAudioManager();

