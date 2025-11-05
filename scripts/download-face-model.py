import kagglehub
import os
import shutil
import json

# Create the target directory if it doesn't exist
target_dir = os.path.join('public', 'models', 'face_detection')
os.makedirs(target_dir, exist_ok=True)
print(f"Target directory: {os.path.abspath(target_dir)}")

# Download the model from Kaggle Hub
print("Downloading face detection model from Kaggle Hub...")
model_path = kagglehub.model_download("mediapipe/face-detection/tfJs/full")
print(f"Model downloaded to: {model_path}")

# List all files in the model directory
model_files = os.listdir(model_path)
print(f"Model files: {model_files}")

# Copy all model files to the target directory
for file in model_files:
    source_file = os.path.join(model_path, file)
    target_file = os.path.join(target_dir, file)
    
    if os.path.isfile(source_file):
        shutil.copy2(source_file, target_file)
        print(f"Copied {file} to {target_file}")

# Update the model.json file to use relative paths
model_json_path = os.path.join(target_dir, 'model.json')
if os.path.exists(model_json_path):
    with open(model_json_path, 'r') as f:
        model_json = json.load(f)
    
    # Update paths to be relative
    if 'weightsManifest' in model_json and len(model_json['weightsManifest']) > 0:
        for manifest in model_json['weightsManifest']:
            if 'paths' in manifest:
                manifest['paths'] = [os.path.basename(p) for p in manifest['paths']]
        
        # Write the updated model.json back to disk
        with open(model_json_path, 'w') as f:
            json.dump(model_json, f, indent=2)
        print("Updated model.json with relative paths")

print("\nModel download and setup completed successfully!")
print(f"Model files are now available in: {os.path.abspath(target_dir)}")
print("You can now use the local model in your application.") 