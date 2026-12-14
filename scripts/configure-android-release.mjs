import fs from 'node:fs';

const variablesPath = 'android/variables.gradle';
let variables = fs.readFileSync(variablesPath, 'utf8');
for (const [key, value] of Object.entries({ minSdkVersion: 24, compileSdkVersion: 36, targetSdkVersion: 36 })) {
  const re = new RegExp('(' + key + '\\s*=\\s*)\\d+');
  if (!re.test(variables)) throw new Error('Could not locate ' + key + ' in variables.gradle');
  variables = variables.replace(re, '$1' + value);
}
fs.writeFileSync(variablesPath, variables);

const gradlePath = 'android/app/build.gradle';
let gradle = fs.readFileSync(gradlePath, 'utf8');
const defaultConfigStart = gradle.indexOf('defaultConfig {');
if (defaultConfigStart < 0) throw new Error('Could not locate defaultConfig in app/build.gradle');
const defaultConfigEnd = gradle.indexOf('\n    }', defaultConfigStart);
if (defaultConfigEnd < 0) throw new Error('Could not locate end of defaultConfig');
let defaultConfig = gradle.slice(defaultConfigStart, defaultConfigEnd);
if (!/versionCode\s+\d+/.test(defaultConfig)) throw new Error('Could not locate versionCode in defaultConfig');
if (!/versionName\s+["'][^"']+["']/.test(defaultConfig)) throw new Error('Could not locate versionName in defaultConfig');
defaultConfig = defaultConfig.replace(/versionCode\s+\d+/, 'versionCode 5');
defaultConfig = defaultConfig.replace(/versionName\s+["'][^"']+["']/, "versionName '1.0.4'");
gradle = gradle.slice(0, defaultConfigStart) + defaultConfig + gradle.slice(defaultConfigEnd);

if (!gradle.includes('signingConfigs {')) {
  const signing = [
    'signingConfigs {',
    '        release {',
    "            storeFile file(System.getenv('ANDROID_KEYSTORE_PATH'))",
    "            storePassword System.getenv('KEYSTORE_PASSWORD')",
    "            keyAlias System.getenv('KEY_ALIAS')",
    "            keyPassword System.getenv('KEY_PASSWORD')",
    '        }',
    '    }',
    '',
    '    '
  ].join(String.fromCharCode(10));
  if (!gradle.includes('buildTypes {')) throw new Error('Could not locate buildTypes in app/build.gradle');
  gradle = gradle.replace('buildTypes {', signing + 'buildTypes {');
}
const buildTypesIndex = gradle.indexOf('buildTypes {');
const releaseIndex = gradle.indexOf('release {', buildTypesIndex);
if (buildTypesIndex < 0 || releaseIndex < 0) throw new Error('Could not locate release build type');
if (!gradle.slice(releaseIndex, releaseIndex + 180).includes('signingConfig signingConfigs.release')) {
  gradle = gradle.slice(0, releaseIndex + 'release {'.length) + String.fromCharCode(10) + '            signingConfig signingConfigs.release' + gradle.slice(releaseIndex + 'release {'.length);
}
fs.writeFileSync(gradlePath, gradle);
console.log('Android release configured: versionName=1.0.4, versionCode=5, minSdk=24, targetSdk=36.');
