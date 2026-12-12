#!/usr/bin/env node
/**
 * Ensures Expo/RN Android Gradle plugins resolve Node from android/local.properties
 * (Android Studio GUI apps often lack nvm on PATH).
 */
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const sharedDir = path.join(
  root,
  "node_modules/expo-modules-autolinking/android/expo-gradle-plugin/expo-autolinking-plugin-shared/src/main/kotlin/expo/modules/plugin"
);
const settingsPluginFile = path.join(
  root,
  "node_modules/expo-modules-autolinking/android/expo-gradle-plugin/expo-autolinking-settings-plugin/src/main/kotlin/expo/modules/plugin/ExpoAutolinkingSettingsPlugin.kt"
);
const settingsExtFile = path.join(
  root,
  "node_modules/expo-modules-autolinking/android/expo-gradle-plugin/expo-autolinking-settings-plugin/src/main/kotlin/expo/modules/plugin/ExpoAutolinkingSettingsExtension.kt"
);
const commandBuilderFile = path.join(
  root,
  "node_modules/expo-modules-autolinking/android/expo-gradle-plugin/expo-autolinking-plugin-shared/src/main/kotlin/expo/modules/plugin/AutolinkigCommandBuilder.kt"
);

if (!fs.existsSync(sharedDir)) {
  console.warn("[ensure-android-node] expo-modules-autolinking not installed; skip");
  process.exit(0);
}

const nodeBinaryKt = `package expo.modules.plugin

import java.io.File

object NodeBinary {
  fun executable(settingsRootDir: File? = null): String {
    val fromProperty = System.getProperty("NODE_BINARY")?.trim()
    if (!fromProperty.isNullOrEmpty() && File(fromProperty).exists()) {
      return fromProperty
    }

    val fromEnv = System.getenv("NODE_BINARY")?.trim()
    if (!fromEnv.isNullOrEmpty() && File(fromEnv).exists()) {
      return fromEnv
    }

    val roots = mutableListOf<File>()
    if (settingsRootDir != null) {
      roots += settingsRootDir
      settingsRootDir.parentFile?.let { roots += it }
    }
    System.getProperty("user.dir")?.let { roots += File(it) }

    for (root in roots) {
      val candidates = listOf(
        File(root, "local.properties"),
        File(root, "android/local.properties"),
      )
      for (propsFile in candidates) {
        if (!propsFile.exists()) continue
        propsFile.readLines().forEach { line ->
          val trimmed = line.trim()
          if (trimmed.startsWith("NODE_BINARY=")) {
            val path = trimmed.removePrefix("NODE_BINARY=").trim()
            if (path.isNotEmpty() && File(path).exists()) {
              return path
            }
          }
        }
      }
    }

    return "node"
  }
}
`;

fs.writeFileSync(path.join(sharedDir, "NodeBinary.kt"), nodeBinaryKt);

function patchFile(file, replacements) {
  if (!fs.existsSync(file)) return false;
  let src = fs.readFileSync(file, "utf8");
  let changed = false;
  for (const [from, to] of replacements) {
    if (src.includes(to.trim().slice(0, 40))) continue;
    if (!src.includes(from)) continue;
    src = src.replace(from, to);
    changed = true;
  }
  if (changed) fs.writeFileSync(file, src);
  return changed;
}

patchFile(settingsPluginFile, [
  [
    `env.commandLine("node", "--print", "require.resolve('expo-modules-autolinking/package.json', { paths: [require.resolve('expo/package.json')] })")`,
    `env.commandLine(NodeBinary.executable(settings.rootDir), "--print", "require.resolve('expo-modules-autolinking/package.json', { paths: [require.resolve('expo/package.json')] })")`,
  ],
]);

patchFile(settingsExtFile, [
  [
    `env.commandLine("node", "--print", "require.resolve('@react-native/gradle-plugin/package.json', { paths: [require.resolve('react-native/package.json')] })")`,
    `env.commandLine(NodeBinary.executable(settings.rootDir), "--print", "require.resolve('@react-native/gradle-plugin/package.json', { paths: [require.resolve('react-native/package.json')] })")`,
  ],
  [
    `env.commandLine("node", "--print", "require.resolve('react-native/package.json')")`,
    `env.commandLine(NodeBinary.executable(settings.rootDir), "--print", "require.resolve('react-native/package.json')")`,
  ],
]);

patchFile(commandBuilderFile, [
  [
    `  private val baseCommand = listOf(
    "node",`,
    `  private val baseCommand = listOf(
    NodeBinary.executable(),`,
  ],
]);

const expoHelperFile = path.join(
  root,
  "node_modules/expo-modules-core/expo-module-gradle-plugin/src/main/kotlin/expo/modules/plugin/gradle/ExpoGradleHelperExtension.kt"
);
patchFile(expoHelperFile, [
  [
    `    reactNativeDir = reactNativeDirFromSource ?: File(
      project.providers.exec { env ->
        env.workingDir(project.rootDir)
        env.commandLine("node", "--print", "require.resolve('react-native/package.json')")
      }.standardOutput.asText.get().trim()
    ).parentFile`,
    `    val fromNodeModules = File(project.rootDir, "../node_modules/react-native")
    reactNativeDir = reactNativeDirFromSource ?: if (fromNodeModules.exists()) {
      fromNodeModules.canonicalFile
    } else {
      File(
        project.providers.exec { env ->
          env.workingDir(project.rootDir)
          env.commandLine("node", "--print", "require.resolve('react-native/package.json')")
        }.standardOutput.asText.get().trim()
      ).parentFile
    }`,
  ],
]);

const autolinkingGradle = path.join(root, "node_modules/expo/scripts/autolinking.gradle");
patchFile(autolinkingGradle, [
  [
    `def autolinkingPath = ["node", "--print", "require.resolve('expo-modules-autolinking/package.json', { paths: [require.resolve('expo/package.json')] })"]`,
    `def nodeBinary = {
  def fromEnv = System.getenv("NODE_BINARY")
  if (fromEnv && new File(fromEnv).canExecute()) return fromEnv
  def propsFile = new File(rootDir, "local.properties")
  if (propsFile.exists()) {
    def props = new Properties()
    propsFile.withInputStream { props.load(it) }
    def fromProps = props.getProperty("NODE_BINARY")
    if (fromProps && new File(fromProps).canExecute()) return fromProps
  }
  return "node"
}()
def autolinkingPath = [nodeBinary, "--print", "require.resolve('expo-modules-autolinking/package.json', { paths: [require.resolve('expo/package.json')] })"]`,
  ],
]);

const getAppConfigGradle = path.join(
  root,
  "node_modules/expo-constants/scripts/get-app-config-android.gradle"
);
patchFile(getAppConfigGradle, [
  [
    `def expoConstantsDir = project.providers.exec {
  workingDir(projectDir)
  commandLine("node", "-e", "console.log(require('path').dirname(require.resolve('expo-constants/package.json')));")
}.standardOutput.asText.get().trim()`,
    `def expoConstantsDir = projectDir.parentFile.absolutePath`,
  ],
  [
    `def nodeExecutableAndArgs = config.nodeExecutableAndArgs ?: ["node"]`,
    `def resolvedNode = {
  if (rootProject.ext.has("NODE_BINARY")) {
    def n = rootProject.ext.NODE_BINARY.toString()
    if (new File(n).canExecute()) return n
  }
  def fromEnv = System.getenv("NODE_BINARY")
  if (fromEnv && new File(fromEnv).canExecute()) return fromEnv
  def propsFile = new File(rootDir, "local.properties")
  if (propsFile.exists()) {
    def props = new Properties()
    propsFile.withInputStream { props.load(it) }
    def fromProps = props.getProperty("NODE_BINARY")
    if (fromProps && new File(fromProps).canExecute()) return fromProps
  }
  return "node"
}()
def nodeExecutableAndArgs = config.nodeExecutableAndArgs ?: [resolvedNode]`,
  ],
]);

console.log("[ensure-android-node] Android Node path patches applied");
