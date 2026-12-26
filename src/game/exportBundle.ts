/**
 * Godot 4.7 & Android APK Export package for EXODUS.
 * Generates downloadable project.godot, export_presets.cfg, GitHub Actions workflow,
 * and compilation scripts.
 */

export const GODOT_PROJECT_FILE = `; Engine configuration file for EXODUS
; Official export definition for Godot 4.7 Android Landscape Fullscreen

[application]

config/name="EXODUS"
config/description="Action RPG survivor roguelite de ciencia ficción militar para Android"
config/version="1.0.0"
run/main_scene="res://scenes/main.tscn"
config/features=PackedStringArray("4.7", "Mobile")
config/icon="res://icon.svg"

[display]

window/size/viewport_width=1280
window/size/viewport_height=720
window/size/mode=3 ; Mode 3 = Fullscreen
window/size/resizable=true
window/size/borderless=true
window/stretch/mode="canvas_items"
window/stretch/aspect="keep"
window/handheld/orientation=4 ; 4 = Sensor Landscape (horizontal)

[rendering]

renderer/rendering_method="mobile"
textures/vram_compression/import_etc2_astc=true
`;

export const EXPORT_PRESETS_FILE = `[preset.0]

name="Android"
platform="Android"
runnable=true
advanced_options=false
dedicated_server=false
custom_features=""
export_filter="all_resources"
include_filter=""
exclude_filter=""
export_path="build/android/exodus.apk"

[preset.0.options]

custom_template/debug=""
custom_template/release=""
gradle_build/use_gradle_build=false
architectures/arm64-v8a=true
architectures/armeabi-v7a=false
architectures/x86_64=false
package/unique_name="com.exodus.game"
package/name="EXODUS"
package/signed=true
package/classification_code=""
package/retain_data_on_uninstall=false
package/exclude_from_recents=false
version/code=1
version/name="1.0.0"
package/min_sdk="24"
package/target_sdk="34"
screen/orientation=4 ; Sensor Landscape (horizontal)
screen/support_small=false
screen/support_normal=true
screen/support_large=true
screen/support_xlarge=true
screen/immersive_mode=true ; Oculta barra inferior de 3 botones y barra de estado de Android
`;

export const GITHUB_WORKFLOW_FILE = `name: Compilar APK de EXODUS (Godot 4.7)

on:
  push:
    branches: [ "main", "master" ]
  workflow_dispatch:

jobs:
  build-android:
    name: Compilar APK Android
    runs-on: ubuntu-latest
    steps:
      - name: Checkout del repositorio
        uses: actions/checkout@v4

      - name: Instalar Java JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: 'temurin'
          java-version: '17'

      - name: Instalar Android SDK & Build Tools
        uses: android-actions/setup-android@v3
        with:
          api-level: 34
          build-tools-version: '34.0.0'
          cache: true

      - name: Descargar e instalar Godot Engine 4.7 Export Templates
        run: |
          GODOT_VERSION="4.7-stable"
          wget -q https://github.com/godotengine/godot/releases/download/\${GODOT_VERSION}/Godot_v\${GODOT_VERSION}_linux.x86_64.zip
          unzip -q Godot_v\${GODOT_VERSION}_linux.x86_64.zip
          mv Godot_v\${GODOT_VERSION}_linux.x86_64 /usr/local/bin/godot
          chmod +x /usr/local/bin/godot
          
          mkdir -p ~/.local/share/godot/export_templates/4.7.stable
          wget -q https://github.com/godotengine/godot/releases/download/\${GODOT_VERSION}/Godot_v\${GODOT_VERSION}_export_templates.tpz
          unzip -q Godot_v\${GODOT_VERSION}_export_templates.tpz -d ~/.local/share/godot/export_templates/4.7.stable

      - name: Exportar proyecto Android (.apk)
        run: |
          mkdir -p build/android
          godot --headless --export-release "Android" build/android/exodus.apk

      - name: Subir artefacto APK
        uses: actions/upload-artifact@v4
        with:
          name: exodus-android-apk
          path: build/android/exodus.apk
`;

export const LOCAL_BUILD_SCRIPT = `#!/usr/bin/env bash
# Script para compilar el APK de EXODUS en local
set -e

echo "=== EXODUS: Compilando APK para Android (Godot 4.7) ==="
mkdir -p build/android

GODOT_BIN=""
if command -v godot &> /dev/null; then
    GODOT_BIN="godot"
elif [ -f "/usr/local/bin/godot" ]; then
    GODOT_BIN="/usr/local/bin/godot"
else
    echo "ERROR: No se encontró 'godot' en el sistema."
    echo "Asegúrate de instalar Godot 4.7 y tener configurado el Android SDK."
    exit 1
fi

echo "Exportando en modo headless a build/android/exodus.apk..."
$GODOT_BIN --headless --export-release "Android" build/android/exodus.apk

echo "¡Compilación exitosa! Archivo generado en: build/android/exodus.apk"
`;

export const BUILD_INSTRUCTIONS = `# EXODUS — GUÍA DE COMPILACIÓN Y OBTENCIÓN DEL APK (Android)

## Métodos Disponibles:

### Método 1: Compilación Automática en la Nube con GitHub Actions (Recomendado)
1. Coloca el archivo 'android_build.yml' dentro de '.github/workflows/android_build.yml' en tu repositorio de GitHub.
2. Cada vez que hagas 'git push' a la rama 'main' (o pulses 'Run workflow' en la pestaña Actions), GitHub compilará automáticamente el archivo 'exodus.apk'.
3. Ve a la pestaña 'Actions' de tu repositorio, haz clic en la última ejecución y descarga el archivo 'exodus-android-apk.zip' que contiene 'exodus.apk' listo para instalar en tu teléfono.

### Método 2: Compilación Local en tu Computadora
1. Abre tu proyecto en Godot 4.7 con los archivos 'project.godot' y 'export_presets.cfg'.
2. Instala las plantillas de exportación de Android desde 'Proyecto > Instalar plantillas de compilación de Android'.
3. Ejecuta en tu terminal:
   chmod +x build_apk.sh && ./build_apk.sh
4. El archivo final se generará en: build/android/exodus.apk.

### Configuración de Pantalla Completa y Orientación:
- Orientación: Horizontal obligatoria (Sensor Landscape).
- Modo de pantalla: Immersive Fullscreen (oculta automáticamente los 3 botones inferiores de navegación de Android y la barra de estado).
`;

export function downloadTextFile(filename: string, content: string, mimeType = 'text/plain'): void {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadAllExportFiles(): void {
  downloadTextFile('project.godot', GODOT_PROJECT_FILE, 'text/plain');
  setTimeout(() => downloadTextFile('export_presets.cfg', EXPORT_PRESETS_FILE, 'text/plain'), 200);
  setTimeout(() => downloadTextFile('android_build.yml', GITHUB_WORKFLOW_FILE, 'text/yaml'), 400);
  setTimeout(() => downloadTextFile('build_apk.sh', LOCAL_BUILD_SCRIPT, 'application/x-sh'), 600);
  setTimeout(() => downloadTextFile('INSTRUCCIONES_APK.md', BUILD_INSTRUCTIONS, 'text/markdown'), 800);
}
