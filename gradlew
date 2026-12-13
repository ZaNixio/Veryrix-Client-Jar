#!/usr/bin/env sh

#
# Copyright © 2015-2021 the original authors.
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#      http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.
#

if [ -n "$DEBUG" ] ; then
    echo "$@"
fi

app_home=`dirname "$0"`
[ -z "$app_home" ] && app_home=.

BASENAME=`basename "$0"`
DEFAULT_JVM_OPTS=""

# Determine the Java command to use to start the JVM.
if [ -n "$JAVA_HOME" ] ; then
    if [ -x "$JAVA_HOME/bin/sh" ] ; then
        JAVACMD="$JAVA_HOME/bin/java"
    else
        die "ERROR: JAVA_HOME is set to an invalid directory: $JAVA_HOME"
    fi
else
    JAVACMD="java"
    which java >/dev/null 2>&1 || die "ERROR: JAVA_HOME is not set and no 'java' command could be found in your PATH."
fi

# Increase the maximum heap, if we can
if [ -n "$DEFAULT_JVM_OPTS" ] ; then
    exec "$JAVACMD" $DEFAULT_JVM_OPTS -jar "$app_home/gradle/wrapper/gradle-wrapper.jar" "$@"
else
    exec "$JAVACMD" -jar "$app_home/gradle/wrapper/gradle-wrapper.jar" "$@"
fi
