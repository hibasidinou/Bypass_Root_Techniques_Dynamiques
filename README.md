#  Android Mobile Security Lab — Frida, Objection & Root Detection Bypass

**Author:** Hiba Sidinou

**Target Application:** `com.scottyab.rootbeer.sample` (RootBeer Sample)

**Environment:**

* Android Emulator 13 (x86_64)
* Windows 10
* Frida 17.9.11
* Objection 1.12.4
* ADB

---

# 📚 Table of Contents

1. Objectives
2. Environment Setup
3. Frida Installation & Connection
4. Understanding Frida
5. First Frida Script (hello.js)
6. Java Root Detection Bypass
7. Native Root Detection Bypass
8. Root Bypass with Objection
9. Native Analysis with frida-trace
10. Additional Tools
11. Results
12. Conclusion

---

# 🎯 Objectives

The goal of this lab is to learn how Android applications detect rooted devices and how dynamic instrumentation tools can be used to:

* Inject code into Android applications
* Monitor runtime behavior
* Hook Java methods
* Hook native functions
* Bypass root detection mechanisms
* Analyze application security controls

The target application used throughout this lab is **RootBeer Sample**, a well-known Android application designed to demonstrate root detection techniques.

---

# 🖥️ Environment Setup

| Component        | Version       |
| ---------------- | ------------- |
| Windows          | 10            |
| Android Emulator | Android 13    |
| Architecture     | x86_64        |
| Python           | 3.13          |
| Frida            | 17.9.11       |
| Objection        | 1.12.4        |
| ADB              | emulator-5554 |

---

# ⚙️ Frida Installation & Connection

## Installed Versions

```powershell
python --version
pip --version
frida --version
objection --version
adb devices
```

### Screenshot

![Versions](screenshots/versions_python_pip_frida.png)

---

## Installing Objection

```powershell
pip install --user pipx
python -m pipx ensurepath
pipx install objection
```

### Screenshots

![Pipx](screenshots/pipx_installation_nd_adding_topath.png)

![Objection Installation](screenshots/objection_installation_upgrade.png)

![Objection Version](screenshots/objection_version_objection_help.png)

---

## Determining Emulator Architecture

```powershell
adb shell getprop ro.product.cpu.abi
```

Result:

```text
x86_64
```

### Screenshot

![ABI](screenshots/abi.png)

---

## Deploying Frida Server

```powershell
adb push frida-server /data/local/tmp/
adb shell chmod 755 /data/local/tmp/frida-server
adb shell "/data/local/tmp/frida-server -l 0.0.0.0"
```

### Screenshot

![Push Frida Server](screenshots/push_frida_server_chmod755.png)

---

## Port Forwarding

```powershell
adb forward tcp:27042 tcp:27042
adb forward tcp:27043 tcp:27043
```

### Screenshot

![ADB Forward](screenshots/adb_forward.png)

---

## Verifying Connectivity

```powershell
frida-ps -Uai
```

### Screenshot

![Frida PS](screenshots/frida_ps_Uai.png)

RootBeer Sample appears correctly in the application list.

---

#  Understanding Frida

Before writing hooks, it is important to understand the most commonly used Frida options.

## -U

```bash
frida -U
```

Targets a USB-connected Android device or emulator.

---

## -f

```bash
frida -U -f com.scottyab.rootbeer.sample
```

Spawn mode:

* launches the application
* injects Frida before application code executes
* useful for catching checks performed very early

---

## -n

```bash
frida -U -n com.scottyab.rootbeer.sample
```

Attach mode:

* attaches to an already running process
* useful when spawn mode causes crashes

---

## Java.perform()

```javascript
Java.perform(function() {
    // hooks
});
```

Ensures the Android Java VM is fully initialized before hooks are installed.

---

#  First Frida Script (hello.js)

## Script

```javascript
Java.perform(function () {
  console.log("[+] Script injecté: Java.perform OK");
});
```

This script simply verifies that Frida successfully injects JavaScript code into the target application.

---

## Execution

```powershell
frida -U -f com.scottyab.rootbeer.sample -l hello.js
```

Observed output:

```text
Connected to Android Emulator 5554 (id=emulator-5554)
[+] Script injecté: Java.perform OK
```

### Screenshot

![Hello JS](screenshots/hello_js_frida_result.png)

---

#  Java Root Detection Bypass

Many Android applications detect root using:

* Build.TAGS
* File.exists()
* Runtime.exec()
* Third-party libraries such as RootBeer

The goal is to hook these mechanisms and force harmless responses.

---

## Script: bypass_root_basic.js

The script implements several hooks:

### Build.TAGS

Forces:

```text
release-keys
```

instead of suspicious values such as:

```text
test-keys
```

---

### RootBeer

Hooks:

```java
RootBeer.isRooted()
```

and forces:

```java
false
```

---

### File.exists()

Blocks checks against:

```text
/system/bin/su
/system/xbin/su
/system/bin/busybox
/system/xbin/busybox
```

---

### Runtime.exec()

Blocks commands such as:

```text
su
which su
busybox
```

---

## Execution

```powershell
frida -U -f com.scottyab.rootbeer.sample -l bypass_root_basic.js --no-pause
```

### Screenshot

![Java Bypass](screenshots/bypass_root_basic_frida_result.png)

---

## Result

Example logs:

```text
[+] Build.TAGS -> release-keys
[+] Runtime.exec hooks installés
[+] Bypass Java installé
```

RootBeer now displays:

```text
NOT ROOTED
```

### Screenshot

![After Bypass](screenshots/rootbeer_after_not_rooted.png)

---

# ⚡ Native Root Detection Bypass

Some applications perform root detection directly in native code.

Java hooks alone are insufficient.

---

## Native Checks

Common native functions include:

```c
open()
openat()
access()
stat()
lstat()
```

These functions are used to search for:

```text
su
busybox
magisk
```

---

## Script: bypass_native.js

The script hooks:

```c
open
openat
access
stat
lstat
```

and returns fake failures whenever suspicious paths are detected.

---

## Execution

```powershell
frida -U -f com.scottyab.rootbeer.sample ^
-l bypass_root_basic.js ^
-l bypass_native.js ^
--no-pause
```

### Screenshot

![Native Bypass](screenshots/bypass_native_frida_result.png)

---

## Result

Example logs:

```text
[+] Hooked open
[+] Hooked openat
[+] Hooked access
[+] Hooked stat
[+] Hooked lstat
```

Native root checks are successfully bypassed.

---

#  Root Bypass with Objection

Objection provides a simplified interface built on top of Frida.

---

## Starting Frida

Terminal 1:

```powershell
frida -U -f com.scottyab.rootbeer.sample
```

---

## Starting Objection

Terminal 2:

```powershell
objection -n com.scottyab.rootbeer.sample start
```

---

## Disabling Root Detection

```text
android root disable
```

### Screenshot

![Objection Disable Root](screenshots/disabling_root_from_objection_console.png)

---

## Before Bypass

### Screenshot

![Before](screenshots/rootbeer_before.png)

---

## After Bypass

### Screenshot

![After](screenshots/rootbeer_after_not_rooted.png)

The application now reports:

```text
NOT ROOTED
```

---

#  Native Analysis with frida-trace

To understand how RootBeer performs native checks:

```powershell
frida-trace -U -f com.scottyab.rootbeer.sample -i open -i access -i stat -i openat
```

---

## Observed Native Calls

```text
open("/system/xbin/su")
open("/system/bin/su")
open("/sbin/su")
open("/system/xbin/magisk")
open("/system/xbin/busybox")
```

These calls originate from:

```text
libtool-checker.so
```

---

### Screenshot

![Native Calls](screenshots/frida_trace_native_calls.png)

---

## Analysis

The library directly searches for:

* su
* busybox
* magisk

using libc functions, completely bypassing the Java layer.

This explains why Java-only hooks are not always sufficient.

---

# 🛠️ Additional Tools

## Medusa

Medusa is a Frida-based framework providing pre-built modules for:

* Root Detection Bypass
* SSL Pinning Bypass
* Android Hooking
* iOS Hooking

Medusa was not used during this lab but could be used to automate many Frida tasks.

---

## Magisk

Magisk provides:

* Systemless root
* Root hiding mechanisms
* Additional modules

Magisk was not used during this lab but is commonly combined with Frida in mobile security assessments.

---

# 📊 Results

| Task                    | Status |
| ----------------------- | ------ |
| Frida Installation      | ✅      |
| Objection Installation  | ✅      |
| Frida Server Deployment | ✅      |
| hello.js Injection      | ✅      |
| Java Root Bypass        | ✅      |
| Native Root Bypass      | ✅      |
| Objection Root Bypass   | ✅      |
| frida-trace Analysis    | ✅      |

---

#  Conclusion

This lab demonstrated the use of Frida and Objection for Android dynamic instrumentation.

The following objectives were achieved:

* Deploying Frida on Android
* Injecting custom JavaScript into Android applications
* Building Java hooks
* Building native hooks
* Bypassing root detection mechanisms
* Understanding the differences between Java and native root checks
* Performing runtime analysis using frida-trace

The results show that root detection mechanisms relying solely on Java or native checks can be bypassed when an attacker controls the execution environment and has access to dynamic instrumentation frameworks such as Frida.
