# Workflow de Compilación y Exportación de EXODUS a APK (Godot 4.7 + Android)

Este documento detalla el flujo de trabajo oficial (CI/CD y exportación local) para empaquetar **EXODUS** como una aplicación nativa para Android (`.apk` y `.aab`) utilizando **Godot 4.7**.

---

## 1. Requisitos Previos en el Entorno de Desarrollo

Para exportar proyectos de Godot a Android, asegúrate de tener instalado en tu máquina de desarrollo:

1. **Godot Engine 4.7** (versión con soporte oficial para exportación Android).
2. **Android SDK** (con herramientas de compilación, `apksigner` y `zipalign`).
3. **Java Development Kit (JDK 17)** configurado en las variables de entorno (`JAVA_HOME`).
4. **Android Build Templates** (instalables desde el gestor de plantillas de exportación dentro de Godot).

---

## 2. Configuración del Proyecto en Godot

1. Abre el proyecto en Godot 4.7.
2. Ve a **Proyecto > Exportar**.
3. Añade un ajuste preestablecido de **Android**.
4. Configura los parámetros clave:
   - **Package / Unique Name**: `com.exodus.game`
   - **Minimum SDK**: 24 (Android 7.0)
   - **Target SDK**: 34 o superior
   - **Keystore**: Configura tu clave de firma de lanzamiento (`release.keystore`). Para pruebas locales, puedes usar la clave de depuración (`debug.keystore`).
   - **Orientación**: `Landscape` (Horizontal), acorde a la identidad visual de EXODUS.

---

## 3. Workflow de GitHub Actions para Compilación Automática de APK

Crea el archivo `.github/workflows/android_build.yml` en tu repositorio para automatizar la compilación del APK cada vez que subas cambios o generes un release:

```yaml
name: Compilar APK de EXODUS (Godot 4.7)

on:
  push:
    branches: [ "main", "master" ]
  pull_request:
    branches: [ "main", "master" ]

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
          wget https://github.com/godotengine/godot/releases/download/${GODOT_VERSION}/Godot_v${GODOT_VERSION}_linux.x86_64.zip
          unzip Godot_v${GODOT_VERSION}_linux.x86_64.zip
          mv Godot_v${GODOT_VERSION}_linux.x86_64 /usr/local/bin/godot
          
          mkdir -p ~/.local/share/godot/export_templates/4.7.stable
          wget https://github.com/godotengine/godot/releases/download/${GODOT_VERSION}/Godot_v${GODOT_VERSION}_export_templates.tpz
          unzip Godot_v${GODOT_VERSION}_export_templates.tpz -d ~/.local/share/godot/export_templates/4.7.stable

      - name: Exportar proyecto Android (.apk)
        run: |
          mkdir -p build/android
          godot --headless --export-release "Android" build/android/exodus.apk

      - name: Subir artefacto APK
        uses: actions/upload-artifact@v4
        with:
          name: exodus-android-apk
          path: build/android/exodus.apk
```

---

## 4. Exportación Manual Local

Si prefieres compilar el APK directamente desde tu terminal local con Godot instalado:

```bash
# 1. Crear directorio de compilación
mkdir -p build/android

# 2. Ejecutar exportación en modo headless
godot --headless --export-release "Android" build/android/exodus.apk
```

El archivo resultante `build/android/exodus.apk` estará listo para ser instalado en dispositivos físicos o emuladores Android.
