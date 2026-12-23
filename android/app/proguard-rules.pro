# Threadmark ProGuard rules
-keepattributes *Annotation*
-keepclassmembers class kotlinx.serialization.** { *; }
-keep,allowobfuscation,allowshrinking interface kotlinx.serialization.KSerializer
-keepclassmembers class com.threadmark.app.domain.** { *; }
-keepclassmembers class com.threadmark.app.data.local.** { *; }
