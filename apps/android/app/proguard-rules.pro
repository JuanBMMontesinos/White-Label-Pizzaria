# Add project specific ProGuard rules here.
# Keep Supabase & Ktor serialization models
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod

-keepclassmembers class * {
    @kotlinx.serialization.Serializable <fields>;
}

-keep class kotlinx.serialization.json.** { *; }
-keep class io.github.jan.supabase.** { *; }
-keep class com.pizzaria.app.domain.model.** { *; }
