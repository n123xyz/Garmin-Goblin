import java.io.File
import org.gradle.api.DefaultTask
import org.gradle.api.GradleException
import org.gradle.api.tasks.Input
import org.gradle.api.tasks.TaskAction

open class BuildTask : DefaultTask() {
    @Input
    var rootDirRel: String? = null
    @Input
    var target: String? = null
    @Input
    var release: Boolean? = null

    @TaskAction
    fun assemble() {
        val ndk = System.getenv("NDK_HOME")
            ?: System.getenv("ANDROID_NDK_HOME")
            ?: System.getenv("NDK")
            ?: throw GradleException("NDK_HOME / ANDROID_NDK_HOME environment variable must be set")

        val targetTriple = when (target) {
            "aarch64" -> "aarch64-linux-android"
            "armv7" -> "armv7-linux-androideabi"
            "i686" -> "i686-linux-android"
            "x86_64" -> "x86_64-linux-android"
            else -> "aarch64-linux-android"
        }
        val abiDir = when (target) {
            "aarch64" -> "arm64-v8a"
            "armv7" -> "armeabi-v7a"
            "i686" -> "x86"
            "x86_64" -> "x86_64"
            else -> "arm64-v8a"
        }
        val clangTarget = when (target) {
            "aarch64" -> "aarch64-linux-android24-clang"
            "armv7" -> "armv7a-linux-androideabi24-clang"
            "i686" -> "i686-linux-android24-clang"
            "x86_64" -> "x86_64-linux-android24-clang"
            else -> "aarch64-linux-android24-clang"
        }
        val clangCppTarget = when (target) {
            "aarch64" -> "aarch64-linux-android24-clang++"
            "armv7" -> "armv7a-linux-androideabi24-clang++"
            "i686" -> "i686-linux-android24-clang++"
            "x86_64" -> "x86_64-linux-android24-clang++"
            else -> "aarch64-linux-android24-clang++"
        }

        val llvmBin = File(ndk, "toolchains/llvm/prebuilt/linux-x86_64/bin")
        val cargoBin = File(System.getProperty("user.home"), ".cargo/bin").absolutePath
        val targetEnvKey = targetTriple.uppercase().replace("-", "_")
        val targetEnvKeySmall = targetTriple.replace("-", "_")

        val srcTauriDir = File(project.projectDir, rootDirRel ?: "../../../").canonicalFile
        val isRelease = release == true
        val releaseFlag = if (isRelease) "--release" else ""
        val profileDir = if (isRelease) "release" else "debug"

        val builtSo = File(srcTauriDir, "target/$targetTriple/$profileDir/libgarmin_goblin_lib.so")
        val jniOutDir = File(project.projectDir, "src/main/jniLibs/$abiDir")
        val destSo = File(jniOutDir, "libgarmin_goblin_lib.so")

        // When invoked via `tauri android build`, Tauri CLI already compiled and linked the .so
        // before running Gradle. Only invoke cargo directly if not already built (e.g. Android Studio).
        if (!builtSo.exists()) {
            val cmd = """
                export PATH=${cargoBin}:${llvmBin.absolutePath}:${'$'}PATH
                export CC_$targetEnvKeySmall=${File(llvmBin, clangTarget).absolutePath}
                export CXX_$targetEnvKeySmall=${File(llvmBin, clangCppTarget).absolutePath}
                export AR_$targetEnvKeySmall=${File(llvmBin, "llvm-ar").absolutePath}
                export CARGO_TARGET_${targetEnvKey}_LINKER=${File(llvmBin, clangTarget).absolutePath}
                export CARGO_TARGET_${targetEnvKey}_RUSTFLAGS="-Clink-arg=-landroid -Clink-arg=-llog -Clink-arg=-lOpenSLES"
                cargo build --target $targetTriple $releaseFlag
            """.trimIndent()

            project.exec {
                workingDir(srcTauriDir)
                executable("bash")
                args("-c", cmd)
            }.assertNormalExitValue()
        }

        if (!builtSo.exists()) {
            throw GradleException("Expected built Rust library not found at: ${builtSo.absolutePath}")
        }

        jniOutDir.mkdirs()
        if (!destSo.exists() || destSo.canonicalPath != builtSo.canonicalPath) {
            if (destSo.exists() || java.nio.file.Files.isSymbolicLink(destSo.toPath())) {
                destSo.delete()
            }
            builtSo.copyTo(destSo, overwrite = true)
        }
    }
}
