import os
import subprocess

def check_environment():
    print("🔍 Checking Railway Environment...")
    print(f"Current directory: {os.getcwd()}")
    print(f"Files in current directory: {os.listdir('.')}")
    print(f"Templates directory exists: {os.path.exists('templates')}")
    print(f"Static directory exists: {os.path.exists('static')}")
    
    if os.path.exists('templates'):
        print(f"Files in templates: {os.listdir('templates')}")
    if os.path.exists('static'):
        print(f"Files in static: {os.listdir('static')}")

if __name__ == '__main__':
    check_environment()
