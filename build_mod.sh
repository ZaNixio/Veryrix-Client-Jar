#!/usr/bin/env bash
set -e

SRC_DIR="src/main/java"
RES_DIR="src/main/resources"
BUILD_DIR="/tmp/veiryx_build"
STUB_DIR="/tmp/veiryx_stubs"

rm -rf "$BUILD_DIR" "$STUB_DIR"
mkdir -p "$STUB_DIR/net/fabricmc/api"
mkdir -p "$BUILD_DIR/com/zanixio/client"

# 1. Compile stubs
cat << 'EOF' > "$STUB_DIR/net/fabricmc/api/ClientModInitializer.java"
package net.fabricmc.api;
public interface ClientModInitializer {
    void onInitializeClient();
}
EOF
javac -d "$STUB_DIR" "$STUB_DIR/net/fabricmc/api/ClientModInitializer.java"

# 2. Compile java files
javac -cp "$STUB_DIR" -d "$BUILD_DIR" \
  "src/main/java/com/zanixio/client/Module.java" \
  "src/main/java/com/zanixio/client/ModuleManager.java" \
  "src/main/java/com/zanixio/client/ZaNixioClient.java"

# 3. Copy fabric.mod.json
cp "src/main/resources/fabric.mod.json" "$BUILD_DIR/"

# 4. Create JARs
JAR1="zanixio-client-26.2.jar"
JAR2="veiryx-client-26.2.jar"
rm -f "$JAR1" "$JAR2"

cd "$BUILD_DIR"
jar cf "/app/applet/$JAR1" .
cp "/app/applet/$JAR1" "/app/applet/$JAR2"
cd -

# 5. Create Project ZIP
ZIP_PATH="zanixio-client-26.2-fabric-project.zip"
rm -f "$ZIP_PATH"
zip -r "$ZIP_PATH" src build.gradle settings.gradle gradle.properties .github/workflows/build.yml 2>/dev/null || true

echo "Successfully built veiryx-client-26.2.jar, zanixio-client-26.2.jar, and project ZIP."
ls -lh "$JAR1" "$JAR2" "$ZIP_PATH"
EOF
