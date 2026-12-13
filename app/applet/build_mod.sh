#!/usr/bin/env bash
set -e

SRC_DIR="/tmp/zanixio_src"
BUILD_DIR="/tmp/zanixio_build"

rm -rf "$SRC_DIR" "$BUILD_DIR"
mkdir -p "$SRC_DIR/com/zanixio/client/mixin"
mkdir -p "$SRC_DIR/net/fabricmc/api"
mkdir -p "$SRC_DIR/org/spongepowered/asm/mixin"
mkdir -p "$SRC_DIR/org/spongepowered/asm/mixin/injection"
mkdir -p "$SRC_DIR/org/spongepowered/asm/mixin/injection/callback"
mkdir -p "$SRC_DIR/net/minecraft/client"
mkdir -p "$SRC_DIR/org/apache/logging/log4j"
mkdir -p "$BUILD_DIR"

# 1. Stubs for compilation
cat << 'EOF' > "$SRC_DIR/net/fabricmc/api/ClientModInitializer.java"
package net.fabricmc.api;
public interface ClientModInitializer {
    void onInitializeClient();
}
EOF

cat << 'EOF' > "$SRC_DIR/org/spongepowered/asm/mixin/Mixin.java"
package org.spongepowered.asm.mixin;
import java.lang.annotation.*;
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.CLASS)
public @interface Mixin {
    Class<?>[] value() default {};
    String[] targets() default {};
}
EOF

cat << 'EOF' > "$SRC_DIR/org/spongepowered/asm/mixin/injection/Inject.java"
package org.spongepowered.asm.mixin.injection;
import java.lang.annotation.*;
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.CLASS)
public @interface Inject {
    String[] method();
    String at();
}
EOF

cat << 'EOF' > "$SRC_DIR/org/spongepowered/asm/mixin/injection/At.java"
package org.spongepowered.asm.mixin.injection;
import java.lang.annotation.*;
@Retention(RetentionPolicy.CLASS)
public @interface At {
    String value();
}
EOF

cat << 'EOF' > "$SRC_DIR/org/spongepowered/asm/mixin/injection/callback/CallbackInfo.java"
package org.spongepowered.asm.mixin.injection.callback;
public class CallbackInfo {
    public void cancel() {}
    public boolean isCancelled() { return false; }
}
EOF

cat << 'EOF' > "$SRC_DIR/net/minecraft/client/MinecraftClient.java"
package net.minecraft.client;
public class MinecraftClient {
    public static MinecraftClient getInstance() { return null; }
}
EOF

# 2. fabric.mod.json
cat << 'EOF' > "$SRC_DIR/fabric.mod.json"
{
  "schemaVersion": 1,
  "id": "zanixio",
  "version": "1.0.0",
  "name": "ZaNixio Client",
  "description": "Premium Minecraft Utility & Cheat Client for Fabric",
  "authors": ["ZaNixio Team"],
  "contact": {},
  "license": "MIT",
  "environment": "client",
  "entrypoints": {
    "client": [
      "com.zanixio.client.ZaNixioClient"
    ]
  },
  "mixins": [
    "zanixio.mixins.json"
  ],
  "depends": {
    "fabricloader": ">=0.14.0",
    "minecraft": ">=1.20",
    "java": ">=17"
  }
}
EOF

# 3. zanixio.mixins.json
cat << 'EOF' > "$SRC_DIR/zanixio.mixins.json"
{
  "required": true,
  "package": "com.zanixio.client.mixin",
  "compatibilityLevel": "JAVA_17",
  "mixins": [],
  "client": [
    "MinecraftClientMixin"
  ],
  "injectors": {
    "defaultRequire": 1
  }
}
EOF

# 4. Mod Java files
cat << 'EOF' > "$SRC_DIR/com/zanixio/client/Module.java"
package com.zanixio.client;

public class Module {
    private String name;
    private String category;
    private boolean enabled;
    private int key;

    public Module(String name, String category, int key) {
        this.name = name;
        this.category = category;
        this.enabled = false;
        this.key = key;
    }

    public String getName() { return name; }
    public String getCategory() { return category; }
    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean enabled) { this.enabled = enabled; }
    public void toggle() { this.enabled = !this.enabled; }
    public int getKey() { return key; }
    public void setKey(int key) { this.key = key; }
}
EOF

cat << 'EOF' > "$SRC_DIR/com/zanixio/client/ModuleManager.java"
package com.zanixio.client;

import java.util.ArrayList;
import java.util.List;

public class ModuleManager {
    private static final List<Module> modules = new ArrayList<>();

    public static void init() {
        modules.add(new Module("KillAura", "Combat", 0));
        modules.add(new Module("AutoTotem", "Combat", 0));
        modules.add(new Module("AutoClicker", "Combat", 0));
        modules.add(new Module("Criticals", "Combat", 0));
        modules.add(new Module("TriggerBot", "Combat", 0));
        modules.add(new Module("AimAssist", "Combat", 0));
        modules.add(new Module("Hitbox", "Combat", 0));
        modules.add(new Module("AntiKnockback", "Combat", 0));
        
        modules.add(new Module("Sprint", "Movement", 0));
        modules.add(new Module("Speed", "Movement", 0));
        modules.add(new Module("Fly", "Movement", 0));
        modules.add(new Module("NoFall", "Movement", 0));
        modules.add(new Module("Spider", "Movement", 0));
        modules.add(new Module("Jesus", "Movement", 0));
        modules.add(new Module("Step", "Movement", 0));
        modules.add(new Module("SafeWalk", "Movement", 0));
        
        modules.add(new Module("Fullbright", "Visuals", 0));
        modules.add(new Module("PlayerESP", "Visuals", 0));
        modules.add(new Module("ChestESP", "Visuals", 0));
        modules.add(new Module("Tracers", "Visuals", 0));
        modules.add(new Module("Nametags", "Visuals", 0));
        modules.add(new Module("Xray", "Visuals", 0));
        
        modules.add(new Module("AutoEat", "Player", 0));
        modules.add(new Module("AutoTool", "Player", 0));
        modules.add(new Module("AutoArmor", "Player", 0));
        modules.add(new Module("FastPlace", "Player", 0));
        modules.add(new Module("FastBreak", "Player", 0));
        modules.add(new Module("InventoryCleaner", "Player", 0));
        
        modules.add(new Module("Nuker", "World", 0));
        modules.add(new Module("Scaffold", "World", 0));
        modules.add(new Module("FastMine", "World", 0));
        modules.add(new Module("Coordinates", "World", 0));
        
        modules.add(new Module("ClickGUI", "Settings", 89));
    }

    public static List<Module> getModules() {
        return modules;
    }

    public static Module getModule(String name) {
        for (Module m : modules) {
            if (m.getName().equalsIgnoreCase(name)) return m;
        }
        return null;
    }
}
EOF

cat << 'EOF' > "$SRC_DIR/com/zanixio/client/ZaNixioClient.java"
package com.zanixio.client;

import net.fabricmc.api.ClientModInitializer;

public class ZaNixioClient implements ClientModInitializer {
    public static final String MOD_ID = "zanixio";
    public static boolean guiOpen = false;

    @Override
    public void onInitializeClient() {
        System.out.println("ZaNixio Client initializing for Minecraft Fabric...");
        ModuleManager.init();
        System.out.println("ZaNixio Client loaded successfully with " + ModuleManager.getModules().size() + " modules!");
    }

    public static void toggleGui() {
        guiOpen = !guiOpen;
    }
}
EOF

cat << 'EOF' > "$SRC_DIR/com/zanixio/client/mixin/MinecraftClientMixin.java"
package com.zanixio.client.mixin;

import com.zanixio.client.ZaNixioClient;
import net.minecraft.client.MinecraftClient;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(MinecraftClient.class)
public class MinecraftClientMixin {
    @Inject(method = "tick", at = @At("HEAD"))
    private void onTick(CallbackInfo ci) {
        // ZaNixio tick handler
    }
}
EOF

# 5. Compile Java files
echo "Compiling Java files..."
find "$SRC_DIR" -name "*.java" > /tmp/sources.txt
javac -d "$BUILD_DIR" @/tmp/sources.txt

# 6. Copy JSONs into build dir
cp "$SRC_DIR/fabric.mod.json" "$BUILD_DIR/"
cp "$SRC_DIR/zanixio.mixins.json" "$BUILD_DIR/"

# 7. Create JAR
JAR_PATH="/app/applet/zanixio-client-26.2.jar"
rm -f "$JAR_PATH"
cd "$BUILD_DIR"
jar cf "$JAR_PATH" .
cd -

echo "Successfully built real compiled JAR at $JAR_PATH"
ls -lh "$JAR_PATH"
EOF
