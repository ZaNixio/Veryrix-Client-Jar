package com.zanixio.client;

import net.fabricmc.api.ClientModInitializer;

public class ZaNixioClient implements ClientModInitializer {
    public static final String MOD_ID = "veiryx";
    public static boolean guiOpen = false;

    @Override
    public void onInitializeClient() {
        System.out.println("[Veiryx / ZaNixio Client] Initializing client for Minecraft Fabric...");
        ModuleManager.init();
        System.out.println("[Veiryx / ZaNixio Client] Loaded " + ModuleManager.getModules().size() + " modules successfully. Press 'Y' in-game to open GUI.");
    }

    public static void toggleGui() {
        guiOpen = !guiOpen;
    }
}
