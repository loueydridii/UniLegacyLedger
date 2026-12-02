#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
if [ -f "${PROJECT_ROOT}/.env" ]; then
  set -a
  # shellcheck disable=SC1091
  . "${PROJECT_ROOT}/.env"
  set +a
fi
FABRIC_SAMPLES_DIR="${FABRIC_SAMPLES_DIR:-$(cd "${PROJECT_ROOT}/.." && pwd)/fabric-samples}"
TEST_NETWORK_DIR="${FABRIC_SAMPLES_DIR}/test-network"
CHAINCODE_DIR="${PROJECT_ROOT}/chaincode/unilegacyledger"
CHANNEL_NAME="${FABRIC_CHANNEL:-unilegacychannel}"
CHAINCODE_NAME="${FABRIC_CHAINCODE:-unilegacyledger}"
CHAINCODE_VERSION="${CHAINCODE_VERSION:-1.0}"
CHAINCODE_SEQUENCE="${CHAINCODE_SEQUENCE:-1}"

export PATH="${FABRIC_SAMPLES_DIR}/bin:${PATH}"
if ! command -v go >/dev/null 2>&1 && [ -n "${LOCALAPPDATA:-}" ]; then
  GO_PORTABLE_BIN="$(cygpath -u "${LOCALAPPDATA}" 2>/dev/null || echo "${LOCALAPPDATA}")/Programs/go/bin"
  if [ -d "${GO_PORTABLE_BIN}" ]; then
    export PATH="${GO_PORTABLE_BIN}:${PATH}"
  fi
fi
if ! command -v jq >/dev/null 2>&1 && [ -n "${LOCALAPPDATA:-}" ]; then
  JQ_PORTABLE_DIR="$(cygpath -u "${LOCALAPPDATA}" 2>/dev/null || echo "${LOCALAPPDATA}")/Programs/jq"
  if [ -d "${JQ_PORTABLE_DIR}" ]; then
    export PATH="${JQ_PORTABLE_DIR}:${PATH}"
  fi
fi

case "$(uname -s)" in
  MINGW*|MSYS*|CYGWIN*)
    export MSYS2_ENV_CONV_EXCL="DOCKER_SOCK"
    docker() {
      MSYS_NO_PATHCONV=1 command docker "$@"
    }
    export -f docker
    ;;
esac

echo "Tidying Go chaincode dependencies..."
cd "${CHAINCODE_DIR}"
GO111MODULE=on go mod tidy

echo "Deploying chaincode '${CHAINCODE_NAME}' to channel '${CHANNEL_NAME}'..."
cd "${TEST_NETWORK_DIR}"
./network.sh deployCC \
  -c "${CHANNEL_NAME}" \
  -ccn "${CHAINCODE_NAME}" \
  -ccp "${CHAINCODE_DIR}" \
  -ccl go \
  -ccv "${CHAINCODE_VERSION}" \
  -ccs "${CHAINCODE_SEQUENCE}"

echo "Chaincode '${CHAINCODE_NAME}' deployed and committed."
