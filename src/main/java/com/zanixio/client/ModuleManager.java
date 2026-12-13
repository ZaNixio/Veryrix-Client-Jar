package com.zanixio.client;

import java.util.ArrayList;
import java.util.List;

public class ModuleManager {
    private static final List<Module> modules = new ArrayList<>();

    public static void init() {
        // Combat
        modules.add(new Module("KillAura", "Combat", 0));
        modules.add(new Module("AutoTotem", "Combat", 0));
        modules.add(new Module("AutoClicker", "Combat", 0));
        modules.add(new Module("Criticals", "Combat", 0));
        modules.add(new Module("TriggerBot", "Combat", 0));
        modules.add(new Module("AimAssist", "Combat", 0));
        modules.add(new Module("Hitbox", "Combat", 0));
        modules.add(new Module("AntiKnockback", "Combat", 0));
        modules.add(new Module("TargetStrafe", "Combat", 0));
        modules.add(new Module("ShieldBreaker", "Combat", 0));
        modules.add(new Module("AutoBlock", "Combat", 0));
        modules.add(new Module("ProjectileAssist", "Combat", 0));
        modules.add(new Module("TargetHUD", "Combat", 0));
        modules.add(new Module("Reach", "Combat", 0));

        // Movement
        modules.add(new Module("Sprint", "Movement", 0));
        modules.add(new Module("Speed", "Movement", 0));
        modules.add(new Module("Fly", "Movement", 0));
        modules.add(new Module("NoFall", "Movement", 0));
        modules.add(new Module("Spider", "Movement", 0));
        modules.add(new Module("Jesus", "Movement", 0));
        modules.add(new Module("Step", "Movement", 0));
        modules.add(new Module("SafeWalk", "Movement", 0));
        modules.add(new Module("LongJump", "Movement", 0));
        modules.add(new Module("InventoryMove", "Movement", 0));
        modules.add(new Module("AutoJump", "Movement", 0));
        modules.add(new Module("Freecam", "Movement", 0));
        modules.add(new Module("Timer", "Movement", 0));
        modules.add(new Module("NoSlow", "Movement", 0));
        modules.add(new Module("AirJump", "Movement", 0));

        // Visuals
        modules.add(new Module("Fullbright", "Visuals", 0));
        modules.add(new Module("PlayerESP", "Visuals", 0));
        modules.add(new Module("EntityESP", "Visuals", 0));
        modules.add(new Module("ChestESP", "Visuals", 0));
        modules.add(new Module("Tracers", "Visuals", 0));
        modules.add(new Module("Nametags", "Visuals", 0));
        modules.add(new Module("HealthDisplay", "Visuals", 0));
        modules.add(new Module("ArmorDisplay", "Visuals", 0));
        modules.add(new Module("ItemESP", "Visuals", 0));
        modules.add(new Module("Xray", "Visuals", 0));
        modules.add(new Module("StorageESP", "Visuals", 0));
        modules.add(new Module("CustomHUD", "Visuals", 0));
        modules.add(new Module("Waypoints", "Visuals", 0));
        modules.add(new Module("BlockESP", "Visuals", 0));
        modules.add(new Module("Radar", "Visuals", 0));
        modules.add(new Module("PotionEffects", "Visuals", 0));
        modules.add(new Module("TargetHighlight", "Visuals", 0));

        // Player
        modules.add(new Module("AutoEat", "Player", 0));
        modules.add(new Module("AutoTool", "Player", 0));
        modules.add(new Module("AutoArmor", "Player", 0));
        modules.add(new Module("FastPlace", "Player", 0));
        modules.add(new Module("FastBreak", "Player", 0));
        modules.add(new Module("InventoryCleaner", "Player", 0));
        modules.add(new Module("AutoFish", "Player", 0));
        modules.add(new Module("ChestStealer", "Player", 0));
        modules.add(new Module("AutoRespawn", "Player", 0));
        modules.add(new Module("AntiAFK", "Player", 0));
        modules.add(new Module("AutoSoup", "Player", 0));
        modules.add(new Module("InventoryManager", "Player", 0));
        modules.add(new Module("AutoDrop", "Player", 0));

        // World
        modules.add(new Module("Nuker", "World", 0));
        modules.add(new Module("Scaffold", "World", 0));
        modules.add(new Module("FastMine", "World", 0));
        modules.add(new Module("Coordinates", "World", 0));
        modules.add(new Module("WeatherChanger", "World", 0));
        modules.add(new Module("TimeChanger", "World", 0));
        modules.add(new Module("BlockFinder", "World", 0));
        modules.add(new Module("CaveFinder", "World", 0));
        modules.add(new Module("ResourceFinder", "World", 0));

        // Settings / GUI
        modules.add(new Module("ClickGUI", "Settings", 89)); // 'Y' key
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
