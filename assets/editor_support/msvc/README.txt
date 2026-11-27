Here we have a natvis file for Microsoft Visual Studio, which you can use to make debugging a bit nicer.

Instructions for how to install or customize a natvis file are available here: https://docs.microsoft.com/en-us/visualstudio/debugger/create-custom-views-of-native-objects

The short instructions for using this natvis file are:

1. Copy jai.natvis and jai.natstepfilter to "%USERPROFILE%\Documents\Visual Studio 2022\Visualizers" or whatever the equivalent is for your version of Visual Studio.
2. When compiling your project, pass -natvis as a parameter to the jai compiler.  For example, "jai first.jai -natvis"

If you've done this correctly, when you debug in Visual Studio you should see nicer views in the watch window for arrays, strings, Type_Infos and some Math module types.
