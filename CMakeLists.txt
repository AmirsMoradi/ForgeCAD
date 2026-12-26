cmake_minimum_required(VERSION 3.22)
project(ForgeCAD LANGUAGES CXX)
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
if(NOT WIN32 OR NOT CMAKE_SIZEOF_VOID_P EQUAL 8)
  message(FATAL_ERROR "ForgeCAD currently requires a Windows x64 toolchain")
endif()

set(PYTHON "${CMAKE_CURRENT_SOURCE_DIR}/.venv/Scripts/python.exe")
if(NOT EXISTS "${PYTHON}" OR NOT EXISTS "${CMAKE_CURRENT_SOURCE_DIR}/node_modules/esbuild")
  message(FATAL_ERROR "Run Setup.cmd in the project directory first, then reload CMake.")
endif()
execute_process(COMMAND "${PYTHON}" -c
  "import pathlib,sys; print((pathlib.Path(sys.base_prefix)/('python%d%d.dll'%sys.version_info[:2])).as_posix())"
  OUTPUT_VARIABLE PYDLL OUTPUT_STRIP_TRAILING_WHITESPACE COMMAND_ERROR_IS_FATAL ANY)
if(NOT EXISTS "${PYDLL}")
  message(FATAL_ERROR "Cannot find Python runtime at ${PYDLL}")
endif()
find_program(NODE_EXE NAMES node REQUIRED)
file(GLOB_RECURSE WEB_SOURCES CONFIGURE_DEPENDS "${CMAKE_CURRENT_SOURCE_DIR}/web/*")
add_custom_command(
  OUTPUT "${CMAKE_CURRENT_SOURCE_DIR}/dist/main.js" "${CMAKE_CURRENT_SOURCE_DIR}/dist/main.css" "${CMAKE_CURRENT_SOURCE_DIR}/dist/index.html" "${CMAKE_CURRENT_SOURCE_DIR}/dist/forge.png"
  COMMAND "${NODE_EXE}" bundle.mjs
  DEPENDS bundle.mjs package-lock.json ${WEB_SOURCES}
  WORKING_DIRECTORY "${CMAKE_CURRENT_SOURCE_DIR}"
  COMMENT "Building React and Three.js" VERBATIM)
add_custom_target(web_ui DEPENDS "${CMAKE_CURRENT_SOURCE_DIR}/dist/main.js" "${CMAKE_CURRENT_SOURCE_DIR}/dist/main.css" "${CMAKE_CURRENT_SOURCE_DIR}/dist/index.html" "${CMAKE_CURRENT_SOURCE_DIR}/dist/forge.png")

add_library(layout SHARED layout.cpp)
set_target_properties(layout PROPERTIES PREFIX "")
add_executable(ForgeCAD main.cpp)
add_dependencies(ForgeCAD layout web_ui)
target_compile_definitions(ForgeCAD PRIVATE
  FC_PYTHON=L"${PYTHON}" FC_RUNTIME=L"${PYDLL}" FC_ROOT=L"${CMAKE_CURRENT_SOURCE_DIR}"
  FC_LAYOUT=L"$<TARGET_FILE:layout>")
if(MINGW)
  target_link_options(ForgeCAD PRIVATE -static)
  target_link_options(layout PRIVATE -static)
endif()

enable_testing()
add_test(NAME geometry COMMAND "${PYTHON}" -m unittest test_geometry
  WORKING_DIRECTORY "${CMAKE_CURRENT_SOURCE_DIR}")
set_tests_properties(geometry PROPERTIES ENVIRONMENT "FORGECAD_LAYOUT=$<TARGET_FILE:layout>")
