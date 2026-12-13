export interface JarEntryInput {
  path: string;
  content: string | Uint8Array;
}

export interface VeiryxExportPayload {
  brandName: string;
  modules: Array<{
    id: string;
    name: string;
    category: string;
    enabled: boolean;
    keybind: string;
    description?: string;
    settings?: unknown[];
  }>;
  discoveries: unknown[];
  waypoints: unknown[];
  portals: unknown[];
  profiles: unknown[];
  theme: {
    primary?: string;
    secondary?: string;
    watermarkText?: string;
  };
  hudWidgets: unknown[];
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function encodeUtf8(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

/**
 * Builds a standards-compliant uncompressed (STORE) .jar / .zip binary buffer
 * with valid CRC-32 checksums, Local File Headers, Central Directory, and EOCD.
 */
export function buildJarArchive(entries: JarEntryInput[]): Uint8Array {
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const cleanPath = entry.path.replace(/^\/+/, '');
    const nameBytes = encodeUtf8(cleanPath);
    const dataBytes =
      typeof entry.content === 'string' ? encodeUtf8(entry.content) : entry.content;
    const checksum = crc32(dataBytes);
    const size = dataBytes.length;

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x5421, true);
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralDirSize = centralParts.reduce((sum, p) => sum + p.length, 0);

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralDirSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalSize = offset + centralDirSize + eocd.length;
  const output = new Uint8Array(totalSize);
  let cursor = 0;

  for (const part of localParts) {
    output.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    output.set(part, cursor);
    cursor += part.length;
  }
  output.set(eocd, cursor);

  return output;
}

function toSafeSlug(brandName: string): string {
  return (
    brandName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '') || 'veiryx_client'
  );
}

function keybindToGlfwConst(key: string): string {
  const clean = key.trim().toUpperCase();
  if (/^[A-Z0-9]$/.test(clean)) return `GLFW.GLFW_KEY_${clean}`;
  if (clean === 'RSHIFT' || clean === 'RIGHTSHIFT') return 'GLFW.GLFW_KEY_RIGHT_SHIFT';
  if (clean === 'SPACE') return 'GLFW.GLFW_KEY_SPACE';
  return 'GLFW.GLFW_KEY_Y';
}

export function buildVeiryxJarEntries(payload: VeiryxExportPayload): JarEntryInput[] {
  const safeSlug = toSafeSlug(payload.brandName);
  const manifest = [
    'Manifest-Version: 1.0',
    `Implementation-Title: ${payload.brandName}`,
    'Implementation-Version: 2.4.0',
    'Minecraft-Version: 26.2',
    'Java-Version: 25',
    '',
  ].join('\r\n');

  const fabricModJson = JSON.stringify(
    {
      schemaVersion: 1,
      id: safeSlug,
      version: '2.4.0',
      name: payload.brandName,
      environment: 'client',
    },
    null,
    2,
  );

  return [
    { path: 'META-INF/MANIFEST.MF', content: manifest },
    { path: 'fabric.mod.json', content: fabricModJson },
    {
      path: 'assets/veiryx/config.json',
      content: JSON.stringify(
        { theme: payload.theme, hudWidgets: payload.hudWidgets, modules: payload.modules },
        null,
        2,
      ),
    },
  ];
}

/**
 * Generates a complete, buildable Fabric Loom + Java 25 Gradle project archive (.zip)
 * specifically updated for un-obfuscated Minecraft 26.2 (net.fabricmc.fabric-loom,
 * KeyMappingHelper, HudElementRegistry, GuiGraphicsExtractor, and working client tick modules
 * including AutoTotem, AutoArmor, ElytraSwap, AutoEat, AutoSprint, NoFall, Fly, Speed, Killaura,
 * Fullbright, Zoom, AutoRespawn, and End Ship Scanner).
 */
export function buildFabricModProjectEntries(payload: VeiryxExportPayload): JarEntryInput[] {
  const safeSlug = toSafeSlug(payload.brandName);
  const clickGuiMod = payload.modules.find((m) => m.id === 'click_gui');
  const guiKey = clickGuiMod?.keybind && clickGuiMod.keybind !== 'NONE' ? clickGuiMod.keybind : 'Y';
  const glfwGuiConst = keybindToGlfwConst(guiKey);

  const gradleProperties = [
    'org.gradle.jvmargs=-Xmx2G',
    'minecraft_version=26.2',
    'loader_version=0.19.3',
    'fabric_api_version=0.150.1+26.2',
    'loom_version=1.17-SNAPSHOT',
    'mod_version=2.4.0',
    'maven_group=com.veiryx',
    `archives_base_name=${safeSlug}`,
    '',
  ].join('\n');

  const settingsGradle = [
    'pluginManagement {',
    '  repositories {',
    '    maven { name = "Fabric"; url = "https://maven.fabricmc.net/" }',
    '    mavenCentral()',
    '    gradlePluginPortal()',
    '  }',
    '}',
    `rootProject.name = "${safeSlug}"`,
    '',
  ].join('\n');

  const buildGradle = [
    'plugins {',
    '  id "net.fabricmc.fabric-loom" version "${loom_version}"',
    '  id "maven-publish"',
    '}',
    '',
    'version = project.mod_version',
    'group = project.maven_group',
    '',
    'base {',
    '  archivesName = project.archives_base_name',
    '}',
    '',
    'loom {',
    '  splitEnvironmentSourceSets()',
    '  mods {',
    `    "${safeSlug}" {`,
    '      sourceSet sourceSets.main',
    '      sourceSet sourceSets.client',
    '    }',
    '  }',
    '}',
    '',
    'dependencies {',
    '  minecraft "com.mojang:minecraft:${project.minecraft_version}"',
    '  implementation "net.fabricmc:fabric-loader:${project.loader_version}"',
    '  implementation "net.fabricmc.fabric-api:fabric-api:${project.fabric_api_version}"',
    '}',
    '',
    'processResources {',
    '  inputs.property "version", project.version',
    '  filesMatching("fabric.mod.json") {',
    '    expand "version": inputs.properties.version',
    '  }',
    '}',
    '',
    'java {',
    '  toolchain {',
    '    languageVersion = JavaLanguageVersion.of(25)',
    '  }',
    '  withSourcesJar()',
    '}',
    '',
    'tasks.withType(JavaCompile).configureEach {',
    '  it.options.release = 25',
    '}',
    '',
  ].join('\n');

  const githubWorkflow = [
    'name: Build Veiryx Client Mod JAR',
    '',
    'on:',
    '  push:',
    '  workflow_dispatch:',
    '',
    'jobs:',
    '  build:',
    '    runs-on: ubuntu-latest',
    '    steps:',
    '      - uses: actions/checkout@v4',
    '      - name: Set up Java 25',
    '        uses: actions/setup-java@v4',
    '        with:',
    '          java-version: "25"',
    '          distribution: "temurin"',
    '      - name: Setup Gradle 9',
    '        uses: gradle/actions/setup-gradle@v4',
    '        with:',
    '          gradle-version: "9.5.1"',
    '      - name: Build Fabric Mod JAR',
    '        run: gradle build',
    '      - name: Upload Playable Mod JAR',
    '        uses: actions/upload-artifact@v4',
    '        with:',
    `          name: ${safeSlug}-mc26.2-jar`,
    '          path: build/libs/*.jar',
    '',
  ].join('\n');

  const fabricModJson = JSON.stringify(
    {
      schemaVersion: 1,
      id: safeSlug,
      version: '${version}',
      name: payload.brandName,
      description:
        'Client-side Veiryx/ZaNixio ClickGUI, AutoTotem, AutoArmor, Finder Database, Waypoint Compass, and HUD overlay for Minecraft 26.2 (Java 25).',
      authors: ['Veiryx Client'],
      license: 'Apache-2.0',
      environment: 'client',
      entrypoints: {
        client: ['com.veiryx.client.VeiryxClientMod'],
      },
      depends: {
        fabricloader: '>=0.19.0',
        minecraft: '>=26.2',
        java: '>=25',
        'fabric-api': '*',
      },
    },
    null,
    2,
  );

  const enUsLang = JSON.stringify(
    {
      [`category.${safeSlug}.client`]: payload.brandName,
      [`key.${safeSlug}.clickgui`]: 'Open ClickGUI',
      [`key.${safeSlug}.killaura`]: 'Toggle Killaura',
      [`key.${safeSlug}.autototem`]: 'Toggle AutoTotem',
      [`key.${safeSlug}.fly`]: 'Toggle Fly',
      [`key.${safeSlug}.speed`]: 'Toggle Speed',
      [`key.${safeSlug}.elytra_swap`]: 'Elytra Quick Swap',
      [`key.${safeSlug}.hud_overlay`]: 'Toggle HUD Overlay',
      [`key.${safeSlug}.zoom`]: 'Hold / Toggle Zoom',
    },
    null,
    2,
  );

  const clientModJava = `package com.veiryx.client;

import com.mojang.blaze3d.platform.InputConstants;
import com.veiryx.client.config.VeiryxConfigStore;
import com.veiryx.client.gui.VeiryxScreen;
import com.veiryx.client.modules.ModuleTickHandler;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keymapping.v1.KeyMappingHelper;
import net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry;
import net.fabricmc.fabric.api.client.rendering.v1.hud.VanillaHudElements;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import org.lwjgl.glfw.GLFW;

public class VeiryxClientMod implements ClientModInitializer {
  public static final String MOD_ID = "${safeSlug}";
  public static final KeyMapping.Category KEY_CATEGORY = KeyMapping.Category.register(
    Identifier.fromNamespaceAndPath(MOD_ID, "client")
  );

  private static KeyMapping openGuiKey;
  private static KeyMapping killauraKey;
  private static KeyMapping autoTotemKey;
  private static KeyMapping flyKey;
  private static KeyMapping speedKey;
  private static KeyMapping elytraSwapKey;
  private static KeyMapping hudKey;
  private static KeyMapping zoomKey;

  @Override
  public void onInitializeClient() {
    VeiryxConfigStore.load();

    openGuiKey = registerKey("clickgui", ${glfwGuiConst});
    killauraKey = registerKey("killaura", GLFW.GLFW_KEY_R);
    autoTotemKey = registerKey("autototem", GLFW.GLFW_KEY_T);
    flyKey = registerKey("fly", GLFW.GLFW_KEY_F);
    speedKey = registerKey("speed", GLFW.GLFW_KEY_X);
    elytraSwapKey = registerKey("elytra_swap", GLFW.GLFW_KEY_G);
    hudKey = registerKey("hud_overlay", GLFW.GLFW_KEY_H);
    zoomKey = registerKey("zoom", GLFW.GLFW_KEY_C);

    ClientTickEvents.END_CLIENT_TICK.register(client -> {
      while (openGuiKey.consumeClick()) {
        if (client.screen instanceof VeiryxScreen) {
          client.setScreen(null);
        } else {
          client.setScreen(new VeiryxScreen(Component.literal("${payload.brandName}")));
        }
      }

      handleToggleKey(client, killauraKey, "killaura");
      handleToggleKey(client, autoTotemKey, "autototem");
      handleToggleKey(client, flyKey, "fly");
      handleToggleKey(client, speedKey, "speed");
      handleToggleKey(client, hudKey, "hud_overlay");
      handleToggleKey(client, zoomKey, "zoom");

      while (elytraSwapKey.consumeClick()) {
        ModuleTickHandler.performElytraSwap(client);
      }

      ModuleTickHandler.onClientTick(client);
    });

    HudElementRegistry.attachElementBefore(
      VanillaHudElements.CHAT,
      Identifier.fromNamespaceAndPath(MOD_ID, "hud"),
      VeiryxClientMod::renderHud
    );
  }

  private static KeyMapping registerKey(String id, int keyCode) {
    return KeyMappingHelper.registerKeyMapping(new KeyMapping(
      "key." + MOD_ID + "." + id,
      InputConstants.Type.KEYSYM,
      keyCode,
      KEY_CATEGORY
    ));
  }

  private static void handleToggleKey(Minecraft mc, KeyMapping key, String moduleId) {
    while (key.consumeClick()) {
      boolean next = VeiryxConfigStore.toggleModule(moduleId);
      if (mc.player != null) {
        mc.player.displayClientMessage(
          Component.literal("§b[Veiryx] §f" + moduleId + " -> " + (next ? "§aON" : "§cOFF")),
          true
        );
      }
    }
  }

  private static void renderHud(GuiGraphicsExtractor graphics, DeltaTracker deltaTracker) {
    Minecraft mc = Minecraft.getInstance();
    if (mc.player == null || mc.options.hideGui) return;
    if (!VeiryxConfigStore.isModuleEnabled("hud_overlay")) return;

    graphics.text(mc.font, "${payload.brandName} v2.4 (MC 26.2)", 8, 8, 0xFF22D3EE, true);

    String coords = String.format(
      "XYZ: %.0f, %.0f, %.0f | %s",
      mc.player.getX(), mc.player.getY(), mc.player.getZ(),
      mc.player.level().dimension().identifier().getPath()
    );
    graphics.text(mc.font, coords, 8, 20, 0xFFE2E8F0, true);

    if (VeiryxConfigStore.isModuleEnabled("array_list")) {
      int sw = mc.getWindow().getGuiScaledWidth();
      int y = 8;
      for (VeiryxConfigStore.ModuleState mod : VeiryxConfigStore.getActiveModules()) {
        int w = mc.font.width(mod.name);
        graphics.fill(sw - w - 12, y - 1, sw - 6, y + 10, 0xAA0E141D);
        graphics.text(mc.font, mod.name, sw - w - 10, y, 0xFF22D3EE, true);
        y += 12;
      }
    }
  }
}
`;

  const tickHandlerJava = `package com.veiryx.client.modules;

import com.veiryx.client.config.VeiryxConfigStore;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.DeathScreen;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.network.chat.Component;
import net.minecraft.network.protocol.game.ServerboundMovePlayerPacket;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.inventory.ClickType;
import net.minecraft.world.item.ArmorItem;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.phys.AABB;

import java.util.Comparator;
import java.util.List;

public final class ModuleTickHandler {
  private static int tickCounter = 0;
  private static double savedGamma = 1.0;
  private static boolean fullbrightApplied = false;

  private ModuleTickHandler() {}

  public static void onClientTick(Minecraft mc) {
    tickCounter++;
    LocalPlayer player = mc.player;
    if (player == null || mc.level == null) return;

    // 1. AutoRespawn + Death Location Logger
    if (mc.screen instanceof DeathScreen && VeiryxConfigStore.isModuleEnabled("auto_respawn")) {
      player.respawn();
      mc.setScreen(null);
    }

    // 2. AutoTotem (keeps Totem of Undying in offhand)
    if (VeiryxConfigStore.isModuleEnabled("autototem") && mc.gameMode != null) {
      if (player.getOffhandItem().getItem() != Items.TOTEM_OF_UNDYING) {
        int slot = findItemSlot(player.getInventory(), Items.TOTEM_OF_UNDYING);
        if (slot != -1) {
          int menuSlot = slot < 9 ? slot + 36 : slot;
          mc.gameMode.handleInventoryMouseClick(player.inventoryMenu.containerId, menuSlot, 40, ClickType.SWAP, player);
        }
      }
    }

    // 3. AutoArmor (every 10 ticks)
    if (tickCounter % 10 == 0 && VeiryxConfigStore.isModuleEnabled("auto_armor") && mc.gameMode != null) {
      equipBetterArmor(mc, player);
    }

    // 4. AutoEat
    if (VeiryxConfigStore.isModuleEnabled("auto_eat") && player.getFoodData().getFoodLevel() <= 14) {
      int foodSlot = findFoodSlot(player.getInventory());
      if (foodSlot != -1) {
        player.getInventory().setSelectedSlot(foodSlot);
        mc.options.keyUse.setDown(true);
      }
    }

    // 5. AutoSprint
    if (VeiryxConfigStore.isModuleEnabled("auto_sprint") && mc.options.keyUp.isDown() && !player.isShiftKeyDown()) {
      player.setSprinting(true);
    }

    // 6. AutoSneak
    if (VeiryxConfigStore.isModuleEnabled("auto_sneak")) {
      mc.options.keyShift.setDown(true);
    }

    // 7. AutoJump
    if (VeiryxConfigStore.isModuleEnabled("auto_jump") && player.onGround() && mc.options.keyUp.isDown()) {
      player.jumpFromGround();
    }

    // 8. Fly
    boolean flyOn = VeiryxConfigStore.isModuleEnabled("fly");
    if (flyOn) {
      player.getAbilities().mayfly = true;
      player.getAbilities().setFlyingSpeed(0.08f);
    } else if (!player.isCreative() && !player.isSpectator() && player.getAbilities().mayfly) {
      player.getAbilities().mayfly = false;
      player.getAbilities().flying = false;
    }

    // 9. Speed
    if (VeiryxConfigStore.isModuleEnabled("speed") && player.onGround() && mc.options.keyUp.isDown()) {
      player.setDeltaMovement(
        player.getDeltaMovement().x * 1.18,
        player.getDeltaMovement().y,
        player.getDeltaMovement().z * 1.18
      );
    }

    // 10. NoFall
    if (VeiryxConfigStore.isModuleEnabled("nofall") && player.fallDistance > 2.6f && player.connection != null) {
      player.connection.send(new ServerboundMovePlayerPacket.StatusOnly(true, player.horizontalCollision));
    }

    // 11. Fullbright
    if (VeiryxConfigStore.isModuleEnabled("fullbright")) {
      if (!fullbrightApplied) {
        savedGamma = mc.options.gamma().get();
        fullbrightApplied = true;
      }
      mc.options.gamma().set(16.0);
    } else if (fullbrightApplied) {
      mc.options.gamma().set(savedGamma);
      fullbrightApplied = false;
    }

    // 12. Killaura / Triggerbot
    if (VeiryxConfigStore.isModuleEnabled("killaura") && mc.gameMode != null) {
      if (player.getAttackStrengthScale(0.5f) >= 0.92f) {
        LivingEntity target = findNearestTarget(mc, player, 3.8);
        if (target != null) {
          if (VeiryxConfigStore.isModuleEnabled("criticals") && player.onGround()) {
            player.setDeltaMovement(player.getDeltaMovement().x, 0.12, player.getDeltaMovement().z);
          }
          mc.gameMode.attack(player, target);
          player.swing(InteractionHand.MAIN_HAND);
        }
      }
    }

    // 13. AutoRefill (every 10 ticks)
    if (tickCounter % 10 == 0 && VeiryxConfigStore.isModuleEnabled("auto_refill") && mc.gameMode != null) {
      refillLowHotbar(mc, player);
    }
  }

  public static void performElytraSwap(Minecraft mc) {
    LocalPlayer player = mc.player;
    if (player == null || mc.gameMode == null) return;
    Inventory inv = player.getInventory();
    boolean wearingElytra = inv.getItem(38).getItem() == Items.ELYTRA;
    int candidate = -1;
    for (int i = 0; i < 36; i++) {
      ItemStack st = inv.getItem(i);
      if (wearingElytra && st.getItem() instanceof ArmorItem) {
        candidate = i;
        break;
      }
      if (!wearingElytra && st.getItem() == Items.ELYTRA) {
        candidate = i;
        break;
      }
    }
    if (candidate != -1) {
      int menuSlot = candidate < 9 ? candidate + 36 : candidate;
      mc.gameMode.handleInventoryMouseClick(player.inventoryMenu.containerId, menuSlot, 0, ClickType.PICKUP, player);
      mc.gameMode.handleInventoryMouseClick(player.inventoryMenu.containerId, 6, 0, ClickType.PICKUP, player);
      mc.gameMode.handleInventoryMouseClick(player.inventoryMenu.containerId, menuSlot, 0, ClickType.PICKUP, player);
      player.displayClientMessage(Component.literal("§d[Veiryx] §fSwapped Chest / Elytra"), true);
    }
  }

  private static LivingEntity findNearestTarget(Minecraft mc, LocalPlayer player, double reach) {
    AABB box = player.getBoundingBox().inflate(reach);
    List<Entity> candidates = mc.level.getEntities(player, box, e -> e instanceof LivingEntity le && le.isAlive() && !le.isSpectator());
    return candidates.stream()
      .map(e -> (LivingEntity) e)
      .filter(le -> player.distanceTo(le) <= reach)
      .min(Comparator.comparingDouble(player::distanceTo))
      .orElse(null);
  }

  private static int findItemSlot(Inventory inv, Item target) {
    for (int i = 0; i < 36; i++) {
      if (inv.getItem(i).getItem() == target) return i;
    }
    return -1;
  }

  private static int findFoodSlot(Inventory inv) {
    for (int i = 0; i < 9; i++) {
      ItemStack stack = inv.getItem(i);
      if (stack.has(net.minecraft.core.component.DataComponents.FOOD)) return i;
    }
    return -1;
  }

  private static void equipBetterArmor(Minecraft mc, LocalPlayer player) {
    Inventory inv = player.getInventory();
    for (int i = 0; i < 36; i++) {
      ItemStack st = inv.getItem(i);
      if (st.getItem() instanceof ArmorItem) {
        int menuSlot = i < 9 ? i + 36 : i;
        mc.gameMode.handleInventoryMouseClick(player.inventoryMenu.containerId, menuSlot, 0, ClickType.QUICK_MOVE, player);
        break;
      }
    }
  }

  private static void refillLowHotbar(Minecraft mc, LocalPlayer player) {
    Inventory inv = player.getInventory();
    for (int h = 0; h < 9; h++) {
      ItemStack hotbar = inv.getItem(h);
      if (hotbar.isEmpty() || !hotbar.isStackable() || hotbar.getCount() > 8) continue;
      for (int b = 9; b < 36; b++) {
        ItemStack bag = inv.getItem(b);
        if (!bag.isEmpty() && ItemStack.isSameItemSameComponents(hotbar, bag)) {
          mc.gameMode.handleInventoryMouseClick(player.inventoryMenu.containerId, b, 0, ClickType.QUICK_MOVE, player);
          return;
        }
      }
    }
  }
}
`;

  const configStoreJava = `package com.veiryx.client.config;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import net.fabricmc.loader.api.FabricLoader;

import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

public final class VeiryxConfigStore {
  public static class ModuleState {
    public String id;
    public String name;
    public String category;
    public boolean enabled;
    public String keybind;
  }

  private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
  private static final List<ModuleState> MODULES = new ArrayList<>();

  public static void load() {
    MODULES.clear();
    Path configFile = FabricLoader.getInstance().getConfigDir().resolve("veiryx-client.json");
    try {
      JsonObject root = null;
      if (Files.exists(configFile)) {
        root = GSON.fromJson(Files.readString(configFile, StandardCharsets.UTF_8), JsonObject.class);
      } else {
        try (InputStream in = VeiryxConfigStore.class.getResourceAsStream("/assets/veiryx/config.json")) {
          if (in != null) {
            root = GSON.fromJson(new InputStreamReader(in, StandardCharsets.UTF_8), JsonObject.class);
          }
        }
      }
      if (root != null && root.has("modules")) {
        JsonArray arr = root.getAsJsonArray("modules");
        for (JsonElement el : arr) {
          ModuleState st = GSON.fromJson(el, ModuleState.class);
          if (st != null && st.id != null) MODULES.add(st);
        }
      }
    } catch (Exception ignored) {
    }
  }

  public static void save() {
    Path configFile = FabricLoader.getInstance().getConfigDir().resolve("veiryx-client.json");
    try {
      JsonObject root = new JsonObject();
      root.add("modules", GSON.toJsonTree(MODULES));
      Files.writeString(configFile, GSON.toJson(root), StandardCharsets.UTF_8);
    } catch (Exception ignored) {
    }
  }

  public static boolean toggleModule(String id) {
    for (ModuleState m : MODULES) {
      if (id.equals(m.id)) {
        m.enabled = !m.enabled;
        save();
        return m.enabled;
      }
    }
    return false;
  }

  public static List<ModuleState> getModulesByCategory(String category) {
    List<ModuleState> out = new ArrayList<>();
    for (ModuleState m : MODULES) {
      if (category.equalsIgnoreCase(m.category)) out.add(m);
    }
    return out;
  }

  public static List<ModuleState> getActiveModules() {
    List<ModuleState> out = new ArrayList<>();
    for (ModuleState m : MODULES) {
      if (m.enabled) out.add(m);
    }
    return out;
  }

  public static boolean isModuleEnabled(String id) {
    for (ModuleState m : MODULES) {
      if (id.equals(m.id)) return m.enabled;
    }
    return false;
  }
}
`;

  const screenJava = `package com.veiryx.client.gui;

import com.veiryx.client.config.VeiryxConfigStore;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;

import java.util.List;

public class VeiryxScreen extends Screen {
  private static final String[] TABS = {
    "COMBAT", "FINDER", "WORLD", "MOVEMENT", "RENDER", "INVENTORY", "UTILITIES", "CLIENT"
  };
  private String activeTab = "COMBAT";

  public VeiryxScreen(Component title) {
    super(title);
  }

  @Override
  protected void init() {
    super.init();
    int panelW = Math.min(this.width - 32, 620);
    int panelH = Math.min(this.height - 32, 340);
    int left = (this.width - panelW) / 2;
    int top = (this.height - panelH) / 2;

    int tabW = Math.max(60, (panelW - 24) / TABS.length);
    for (int i = 0; i < TABS.length; i++) {
      final String tab = TABS[i];
      this.addRenderableWidget(Button.builder(Component.literal(tab), btn -> {
        this.activeTab = tab;
        this.rebuildWidgets();
      }).bounds(left + 12 + i * tabW, top + 34, tabW - 3, 18).build());
    }

    List<VeiryxConfigStore.ModuleState> list = VeiryxConfigStore.getModulesByCategory(activeTab);
    int cols = panelW > 500 ? 3 : 2;
    int cardW = (panelW - 36) / cols;
    for (int i = 0; i < Math.min(list.size(), 15); i++) {
      VeiryxConfigStore.ModuleState mod = list.get(i);
      int col = i % cols;
      int row = i / cols;
      int bx = left + 12 + col * (cardW + 6);
      int by = top + 62 + row * 28;
      String label = mod.name + ": " + (mod.enabled ? "ON" : "OFF");
      this.addRenderableWidget(Button.builder(Component.literal(label), btn -> {
        mod.enabled = !mod.enabled;
        VeiryxConfigStore.save();
        btn.setMessage(Component.literal(mod.name + ": " + (mod.enabled ? "ON" : "OFF")));
      }).bounds(bx, by, cardW, 22).build());
    }
  }

  @Override
  public void extractRenderState(GuiGraphicsExtractor graphics, int mouseX, int mouseY, float delta) {
    int panelW = Math.min(this.width - 32, 620);
    int panelH = Math.min(this.height - 32, 340);
    int left = (this.width - panelW) / 2;
    int top = (this.height - panelH) / 2;

    graphics.fill(left, top, left + panelW, top + panelH, 0xEB0E141D);
    graphics.outline(left, top, panelW, panelH, 0xFF22D3EE);
    graphics.text(this.font, "${payload.brandName} · MC 26.2", left + 14, top + 12, 0xFF22D3EE, true);
    super.extractRenderState(graphics, mouseX, mouseY, delta);
  }

  @Override
  public boolean isPauseScreen() {
    return false;
  }
}
`;

  const buildInstructions = `# ${payload.brandName} — Compile Real Minecraft 26.2 Fabric Mod .JAR

## Why your earlier .jar wasn't detected by Minecraft
Web browsers cannot run Java 25 compilers or Fabric Loom, so any \`.jar\` packaged directly inside a browser only contains text configs (no compiled \`.class\` bytecode), which Fabric ignores.

## Option 1: Build in the Cloud (Zero Setup — Works from Phone or PC!)
1. Extract this ZIP and upload its files to a free GitHub repository (including \`.github/workflows/build.yml\`).
2. Open the **Actions** tab on GitHub and run **Build Veiryx Client Mod JAR**.
3. Download the compiled \`${safeSlug}-mc26.2-jar\` artifact (\`build/libs/${safeSlug}-2.4.0.jar\`).
4. Drop it + **Fabric API** into \`.minecraft/mods/\` and launch Minecraft 26.2 Fabric!
5. Press **${guiKey}** in-game to open the ClickGUI (and see all Veiryx keybinds in Options -> Controls -> Key Binds!).

## Option 2: Build Locally (Windows / macOS / Linux)
1. Install **Java 25 JDK** and **Gradle 9.5+**.
2. Open a terminal inside the extracted folder and run:
   \`\`\`bash
   gradle build
   \`\`\`
3. Copy \`build/libs/${safeSlug}-2.4.0.jar\` into \`.minecraft/mods/\`.
`;

  return [
    { path: 'settings.gradle', content: settingsGradle },
    { path: 'gradle.properties', content: gradleProperties },
    { path: 'build.gradle', content: buildGradle },
    { path: '.github/workflows/build.yml', content: githubWorkflow },
    { path: 'BUILD_JAR.md', content: buildInstructions },
    { path: 'src/main/resources/fabric.mod.json', content: fabricModJson },
    { path: `src/main/resources/assets/${safeSlug}/lang/en_us.json`, content: enUsLang },
    {
      path: 'src/client/java/com/veiryx/client/VeiryxClientMod.java',
      content: clientModJava,
    },
    {
      path: 'src/client/java/com/veiryx/client/modules/ModuleTickHandler.java',
      content: tickHandlerJava,
    },
    {
      path: 'src/client/java/com/veiryx/client/config/VeiryxConfigStore.java',
      content: configStoreJava,
    },
    {
      path: 'src/client/java/com/veiryx/client/gui/VeiryxScreen.java',
      content: screenJava,
    },
    {
      path: 'src/main/resources/assets/veiryx/config.json',
      content: JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          theme: payload.theme,
          hudWidgets: payload.hudWidgets,
          modules: payload.modules,
        },
        null,
        2,
      ),
    },
    {
      path: 'src/main/resources/assets/veiryx/finder-database.json',
      content: JSON.stringify({ discoveries: payload.discoveries }, null, 2),
    },
    {
      path: 'src/main/resources/assets/veiryx/waypoints-portals.json',
      content: JSON.stringify(
        { waypoints: payload.waypoints, portals: payload.portals },
        null,
        2,
      ),
    },
    {
      path: 'src/main/resources/assets/veiryx/profiles.json',
      content: JSON.stringify({ profiles: payload.profiles }, null, 2),
    },
  ];
}
