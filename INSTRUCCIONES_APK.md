# EXODUS — GUÍA DE COMPILACIÓN Y OBTENCIÓN DEL APK (Android)

## ¿Por qué salía "Get started with GitHub Actions" en GitHub?
GitHub muestra esa pantalla cuando el repositorio aún no tiene el archivo de flujo de trabajo en la ruta obligatoria:
`.github/workflows/android_build.yml`

Ya hemos creado el archivo directamente en el proyecto. Tienes dos maneras sencillas de activarlo:

---

### Opción A (La más rápida directamente desde tu celular):
1. En la pantalla de GitHub que tienes abierta en tu captura, pulsa el enlace azul que dice:
   👉 **"set up a workflow yourself ->"** (o "Crear un nuevo workflow").
2. En el nombre del archivo arriba pon:
   `.github/workflows/android_build.yml`
3. Pega el siguiente código en el editor:

```yaml
name: Compilar APK de EXODUS (Godot 4.7)

on:
  push:
    branches: [ "main", "master" ]
  workflow_dispatch:

permissions:
  contents: write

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

      - name: Descargar e instalar Godot Engine 4.7 y plantillas de exportación
        run: |
          set -e
          GODOT_VERSION="4.7-stable"
          echo "Descargando Godot Engine ${GODOT_VERSION}..."
          wget -q --show-progress https://github.com/godotengine/godot/releases/download/${GODOT_VERSION}/Godot_v${GODOT_VERSION}_linux.x86_64.zip
          unzip -q Godot_v${GODOT_VERSION}_linux.x86_64.zip
          sudo mv Godot_v${GODOT_VERSION}_linux.x86_64 /usr/local/bin/godot
          sudo chmod +x /usr/local/bin/godot

          mkdir -p ~/.local/share/godot/export_templates/4.7.stable
          echo "Descargando plantillas de exportación Android..."
          wget -q --show-progress https://github.com/godotengine/godot/releases/download/${GODOT_VERSION}/Godot_v${GODOT_VERSION}_export_templates.tpz
          mkdir -p /tmp/godot_templates
          unzip -q Godot_v${GODOT_VERSION}_export_templates.tpz -d /tmp/godot_templates
          cp -r /tmp/godot_templates/templates/* ~/.local/share/godot/export_templates/4.7.stable/

      - name: Generar Keystore de depuración para Android
        run: |
          keytool -keyalg RSA -genkeypair -alias androiddebugkey -keypass android -keystore debug.keystore -storepass android -dname "CN=Android Debug,O=Android,C=US" -validity 9999 -deststoretype pkcs12

      - name: Exportar proyecto Android (.apk)
        run: |
          mkdir -p build/android
          godot --headless --export-release "Android" build/android/exodus.apk || godot --headless --export-debug "Android" build/android/exodus.apk

      - name: Subir artefacto APK para descargar
        uses: actions/upload-artifact@v4
        with:
          name: exodus-android-apk
          path: build/android/exodus.apk
          if-no-files-found: error
          retention-days: 30
```

4. Pulsa el botón verde **"Commit changes..."** y confirma.
5. Inmediatamente ve a la pestaña **Actions** en tu repositorio: verás la acción ejecutándose. Al terminar (unos 2-3 minutos), haz clic en el workflow terminado y en la sección **Artifacts** descarga tu archivo **`exodus-android-apk`** con el APK listo.

---

### Opción B (Sincronizar directamente desde AI Studio a GitHub):
Usa el botón de GitHub de AI Studio en este chat para sincronizar/empujar los archivos del proyecto (que ya incluyen `.github/workflows/android_build.yml`, `project.godot` y `export_presets.cfg`) directamente a tu repositorio `drolando372-cloud/Exodus`.
Al hacer push, GitHub Actions iniciará la compilación automáticamente.
