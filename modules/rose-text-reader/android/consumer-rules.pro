# ML Kit finds its parts by name and makes them with the constructor that takes nothing. Its own rule keeps the classes
# only, and R8 then removes that constructor: every read of a release build would fail.
-keep class * implements com.google.firebase.components.ComponentRegistrar { <init>(); }
