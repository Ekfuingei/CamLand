# CamLand Hyperledger Fabric Chaincode

Production permissioned blockchain for land registry. Complements Polygon for high-assurance government records.

## Chaincode (Go)

- **Location**: `chaincode/camland/`
- **Functions**: RegisterParcel, GetParcel, TransferParcel, SetParcelStatus, RecordTaxPayment, DistributeFee

## Build

```bash
cd fabric/chaincode/camland
go mod tidy
go build .
```

## Deploy

Package and install per your Fabric network topology. Requires Fabric 2.x peer and orderer.

```bash
# Package
peer lifecycle chaincode package camland.tar.gz --path . --lang golang --label camland_1.0

# Install, approve, commit per Fabric docs
```

## Network Config

See `network/` for channel and org config (create as needed for your deployment).
