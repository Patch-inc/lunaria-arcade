#!/bin/sh
# JDK 17, Android SDK 36. Once cached, these tests run with Internet disabled.
# JSON_JAR must point to org.json:json:20250517 (Maven Central), outside the APK.
set -eu
cd "$(dirname "$0")/.."
: "${ANDROID_HOME:?Set ANDROID_HOME to the Android SDK}"
: "${JSON_JAR:?Set JSON_JAR to the absolute path of json-20250517.jar}"
android="$ANDROID_HOME/platforms/android-36/android.jar"
src=app/src/main/java/it/lunaria/arcade
out=app/build/room-tests
mkdir -p "$out"
# Compile production code against Android's checked JSONException. Use a JVM
# JSON implementation at runtime since the platform stubs cannot execute.
javac --release 8 -cp "$android" -d "$out" "$src/RoomService.java" "$src/CardLanServer.java" "$src/NearbyRoom.java"
cp="$out:$JSON_JAR:$android"
javac --release 17 -cp "$cp" -d "$out" tests/java/RoomServiceTest.java tests/java/LanLoopbackTest.java tests/java/NearbyRoomTest.java
java -cp "$cp" it.lunaria.arcade.RoomServiceTest
java -cp "$cp" it.lunaria.arcade.NearbyRoomTest
java -cp "$cp" it.lunaria.arcade.LanLoopbackTest

# Link the production controller only to test doubles for this separate JVM.
# The APK always uses the genuine Google and Android SDKs from Gradle.
radio=app/build/radio-tests
mkdir -p "$radio"
find tests/bridge/doubles -name '*.java' -print > "$radio/sources.txt"
javac --release 17 -cp "$android" -d "$radio" @"$radio/sources.txt" \
    "$src/NearbyBridge.java" "$src/NearbyRoom.java" "$src/RoomService.java"
javac --release 17 -cp "$radio:$JSON_JAR" -d "$radio" tests/bridge/StarTest.java
java -ea -cp "$radio:$JSON_JAR" it.lunaria.arcade.StarTest

# Use the Android class compiled by Gradle, never the permission test double.
main=app/build/intermediates/javac/debug/compileDebugJavaWithJavac/classes
if test -f "$main/it/lunaria/arcade/NearbyPermissions.class"; then
    javac --release 17 -cp "$main:$android" -d "$out" tests/java/PermissionMatrix.java
    java -ea -cp "$main:$out:$android" it.lunaria.arcade.PermissionMatrix
else
    echo "Permission matrix skipped. Build :app:assembleDebug first." >&2
fi
