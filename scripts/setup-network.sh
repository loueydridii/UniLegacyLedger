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
CHANNEL_NAME="${FABRIC_CHANNEL:-unilegacychannel}"

if [ ! -d "${TEST_NETWORK_DIR}" ]; then
  echo "ERROR: fabric-samples/test-network not found at ${TEST_NETWORK_DIR}" >&2
  echo "Clone fabric-samples and install Fabric binaries/images first." >&2
  exit 1
fi

export PATH="${FABRIC_SAMPLES_DIR}/bin:${PATH}"
if ! command -v jq >/dev/null 2>&1 && [ -n "${LOCALAPPDATA:-}" ]; then
  JQ_PORTABLE_DIR="$(cygpath -u "${LOCALAPPDATA}" 2>/dev/null || echo "${LOCALAPPDATA}")/Programs/jq"
  if [ -d "${JQ_PORTABLE_DIR}" ]; then
    export PATH="${JQ_PORTABLE_DIR}:${PATH}"
  fi
fi
export FABRIC_CFG_PATH="${FABRIC_SAMPLES_DIR}/config"

# On Windows Git Bash (MINGW/MSYS), prevent MSYS from rewriting Linux container paths
# passed to Docker (e.g. :/data, /var/run/docker.sock) while keeping Windows .exe path conversion intact.
case "$(uname -s)" in
  MINGW*|MSYS*|CYGWIN*)
    export MSYS2_ENV_CONV_EXCL="DOCKER_SOCK"
    docker() {
      MSYS_NO_PATHCONV=1 command docker "$@"
    }
    export -f docker
    ;;
esac

cd "${TEST_NETWORK_DIR}"

echo "[1/4] Tearing down any previous test-network..."
./network.sh down

echo "[2/4] Starting Hyperledger Fabric test-network with CA and channel '${CHANNEL_NAME}'..."
./network.sh up createChannel -c "${CHANNEL_NAME}" -ca

enroll_user() {
  local org_domain="$1"
  local ca_name="$2"
  local ca_port="$3"
  local ca_dir_name="$4"
  local user_id="$5"
  local user_secret="$6"
  local role="$7"

  local org_dir="${TEST_NETWORK_DIR}/organizations/peerOrganizations/${org_domain}"
  local tls_cert="${TEST_NETWORK_DIR}/organizations/fabric-ca/${ca_dir_name}/ca-cert.pem"
  if [ ! -f "${tls_cert}" ]; then
    tls_cert="${TEST_NETWORK_DIR}/organizations/fabric-ca/${ca_dir_name}/tls-cert.pem"
  fi
  local user_msp="${org_dir}/users/${user_id}@${org_domain}/msp"

  export FABRIC_CA_CLIENT_HOME="${org_dir}"

  echo "Registering and enrolling '${user_id}' (role=${role}) on ${ca_name}..."
  fabric-ca-client register \
    --caname "${ca_name}" \
    --id.name "${user_id}" \
    --id.secret "${user_secret}" \
    --id.type client \
    --id.attrs "role=${role}:ecert,userId=${user_id}:ecert" \
    --tls.certfiles "${tls_cert}"

  fabric-ca-client enroll \
    -u "https://${user_id}:${user_secret}@localhost:${ca_port}" \
    --caname "${ca_name}" \
    -M "${user_msp}" \
    --tls.certfiles "${tls_cert}"

  cp "${org_dir}/msp/config.yaml" "${user_msp}/config.yaml"
}

generate_dev_secret() {
  if command -v openssl >/dev/null 2>&1; then
    openssl rand -hex 16
  else
    LC_ALL=C tr -dc 'a-zA-Z0-9' </dev/urandom | head -c 24
  fi
}

echo "[3/4] Enrolling Org1 (University A) identities..."
enroll_user "org1.example.com" "ca-org1" "7054" "org1" "student1" "${CA_STUDENT1_SECRET:-$(generate_dev_secret)}" "student"
enroll_user "org1.example.com" "ca-org1" "7054" "org1" "sup1" "${CA_SUP1_SECRET:-$(generate_dev_secret)}" "supervisor"
enroll_user "org1.example.com" "ca-org1" "7054" "org1" "researcher1" "${CA_RESEARCHER1_SECRET:-$(generate_dev_secret)}" "researcher"
enroll_user "org1.example.com" "ca-org1" "7054" "org1" "university1" "${CA_UNIVERSITY1_SECRET:-$(generate_dev_secret)}" "university"
enroll_user "org1.example.com" "ca-org1" "7054" "org1" "universityAdmin1" "${CA_UNIVERSITY_ADMIN1_SECRET:-$(generate_dev_secret)}" "universityAdmin"

echo "[4/4] Enrolling Org2 (University B) identities..."
enroll_user "org2.example.com" "ca-org2" "8054" "org2" "sup2" "${CA_SUP2_SECRET:-$(generate_dev_secret)}" "supervisor"
enroll_user "org2.example.com" "ca-org2" "8054" "org2" "university2" "${CA_UNIVERSITY2_SECRET:-$(generate_dev_secret)}" "university"
enroll_user "org2.example.com" "ca-org2" "8054" "org2" "universityAdmin2" "${CA_UNIVERSITY_ADMIN2_SECRET:-$(generate_dev_secret)}" "universityAdmin"

echo "Network and identities ready on channel '${CHANNEL_NAME}'."
