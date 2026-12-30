#!/bin/sh
# The small installer. Run build.sh first. NSIS and RES are the nsis and nsis-resources folders electron-builder downloads.
cd "$(dirname "$0")"; NSISDIR=$NSIS $NSIS/linux/makensis -V2 "-X!addplugindir /x86-unicode $RES/plugins/x86-unicode" small/small.nsi
