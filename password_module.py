"""
Password Module - Password Strength Analysis and Secure Storage
Provides password strength checking using zxcvbn and secure hashing with bcrypt.
"""

from zxcvbn import zxcvbn
from getpass import getpass
import bcrypt


def check_strength(password):
    """
    Analyze password strength using the zxcvbn algorithm.
    
    zxcvbn evaluates password strength by considering:
    - Pattern matching (common passwords, keyboard patterns, dates, etc.)
    - Entropy and complexity
    - Dictionary attacks resistance
    
    Args:
        password (str): The password to analyze
        
    Returns:
        tuple: (response_message, score)
            - response_message: Detailed feedback about password strength
            - score: Integer from 0-4 (0=worst, 4=best)
    """
    if not password:
        return "Error: Password cannot be empty", 0
    
    try:
        result = zxcvbn(password)
    except Exception as e:
        return f"Error analyzing password: {str(e)}", 0
    
    score = result.get("score", 0)
    feedback = result.get("feedback", {})
    warning = feedback.get("warning", "")
    suggestions = feedback.get("suggestions", [])
    
    # Estimate crack time
    crack_times = result.get("crack_times_display", {})
    offline_slow = crack_times.get("offline_slow_hashing_1e4_per_second", "unknown")
    
    # Build response based on score
    score_labels = {
        0: "Very Weak",
        1: "Weak",
        2: "Fair",
        3: "Strong",
        4: "Very Strong"
    }
    
    score_icons = {
        0: "❌",
        1: "⚠️ ",
        2: "⚠️ ",
        3: "✓",
        4: "✓✓"
    }
    
    response = f"{score_icons[score]} {score_labels[score]} Password (Score: {score}/4)"
    response += f"\n   Estimated crack time: {offline_slow}"
    
    if warning:
        response += f"\n   ⚠️  Warning: {warning}"
    
    if suggestions:
        response += "\n   💡 Suggestions:"
        for suggestion in suggestions:
            response += f"\n      • {suggestion}"
    
    if score >= 3:
        response += "\n   🔒 This password provides good security!"
    
    return response, score


def hash_password(password):
    """
    Hash a password using bcrypt with automatic salt generation.
    
    bcrypt is specifically designed for password hashing:
    - Automatically generates cryptographically secure salts
    - Adaptive: can be made slower as computers get faster
    - Resistant to rainbow table attacks
    
    Args:
        password (str): The plaintext password to hash
        
    Returns:
        bytes: The bcrypt hash (includes salt and cost factor)
        
    Raises:
        ValueError: If password is empty
    """
    if not password:
        raise ValueError("Password cannot be empty")
    
    # Generate salt and hash password
    # Default cost factor is 12 (2^12 iterations)
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(password.encode('utf-8'), salt)
    
    return hashed


def verify_password(password_attempt, hashed_password):
    """
    Verify a password against its bcrypt hash.
    
    Args:
        password_attempt (str): The password to verify
        hashed_password (bytes): The stored bcrypt hash
        
    Returns:
        str: Success or failure message
    """
    if not password_attempt:
        return "❌ Error: Password cannot be empty"
    
    try:
        # bcrypt.checkpw handles timing-attack-safe comparison
        if bcrypt.checkpw(password_attempt.encode('utf-8'), hashed_password):
            return "✓ ACCESS GRANTED: Password is correct"
        else:
            return "❌ ACCESS DENIED: Incorrect password"
    except Exception as e:
        return f"❌ Error verifying password: {str(e)}"


def generate_strong_password(length=16):
    """
    Generate a cryptographically secure random password.
    
    Args:
        length (int): Desired password length (default: 16)
        
    Returns:
        str: A strong random password
    """
    import secrets
    import string
    
    # Use all printable characters except ambiguous ones
    alphabet = string.ascii_letters + string.digits + "!@#$%^&*()-_=+[]{}|;:,.<>?"
    
    # Ensure at least one of each type
    password = [
        secrets.choice(string.ascii_lowercase),
        secrets.choice(string.ascii_uppercase),
        secrets.choice(string.digits),
        secrets.choice("!@#$%^&*()-_=+")
    ]
    
    # Fill the rest randomly
    password.extend(secrets.choice(alphabet) for _ in range(length - 4))
    
    # Shuffle to avoid predictable patterns
    import random
    random.SystemRandom().shuffle(password)
    
    return ''.join(password)


if __name__ == "__main__":
    # Example usage and testing
    print("="*70)
    print("PASSWORD MODULE - Interactive Test")
    print("="*70)
    
    # Test password strength checker
    print("\n[1] Password Strength Analysis")
    print("-"*70)
    
    test_passwords = [
        "password",
        "P@ssw0rd123",
        "MyS3cur3P@ssw0rd!2024",
        "correct horse battery staple"
    ]
    
    print("Testing sample passwords:\n")
    for pwd in test_passwords:
        response, score = check_strength(pwd)
        print(f"Password: '{pwd}'")
        print(response)
        print()
    
    # Interactive password test
    print("\n[2] Interactive Password Test")
    print("-"*70)
    
    while True:
        password = getpass("Enter a password to test (or press Enter to skip): ")
        
        if not password:
            print("Skipping interactive test.\n")
            break
        
        response, score = check_strength(password)
        print(f"\n{response}\n")
        
        if score >= 3:
            # Hash and verify
            print("Hashing password...")
            hashed = hash_password(password)
            print(f"Hashed: {hashed.decode()[:60]}...")
            
            # Verify
            attempt = getpass("\nRe-enter password to verify: ")
            result = verify_password(attempt, hashed)
            print(f"\n{result}\n")
            break
        else:
            print("Please try a stronger password.\n")
    
    # Test password generator
    print("[3] Strong Password Generator")
    print("-"*70)
    generated = generate_strong_password(20)
    print(f"Generated password: {generated}")
    response, score = check_strength(generated)
    print(response)
    
    print("\n" + "="*70)
