// CamLand Hyperledger Fabric Chaincode
// Production blockchain - parcel registry, transfers, tax, disputes
package main

import (
	"encoding/json"
	"fmt"

	"github.com/hyperledger/fabric-contract-api-go/contractapi"
)

type CamLandChaincode struct {
	contractapi.Contract
}

type Parcel struct {
	ParcelID     string `json:"parcelId"`
	OwnerID      string `json:"ownerId"`
	Status       string `json:"status"` // active, frozen, disputed
	GeometryHash string `json:"geometryHash"`
	TrustGrade   string `json:"trustGrade"`
}

type Transfer struct {
	TokenID   string `json:"tokenId"`
	SellerID  string `json:"sellerId"`
	BuyerID   string `json:"buyerId"`
	Amount    int64  `json:"amountFcfa"`
	Status    string `json:"status"`
	CreatedAt int64  `json:"createdAt"`
}

func (c *CamLandChaincode) RegisterParcel(ctx contractapi.TransactionContextInterface, parcelID, ownerID, geometryHash, trustGrade string) error {
	key := "parcel:" + parcelID
	existing, _ := ctx.GetStub().GetState(key)
	if existing != nil {
		return fmt.Errorf("parcel %s already registered", parcelID)
	}
	p := Parcel{ParcelID: parcelID, OwnerID: ownerID, Status: "active", GeometryHash: geometryHash, TrustGrade: trustGrade}
	b, _ := json.Marshal(p)
	return ctx.GetStub().PutState(key, b)
}

func (c *CamLandChaincode) GetParcel(ctx contractapi.TransactionContextInterface, parcelID string) (*Parcel, error) {
	key := "parcel:" + parcelID
	b, err := ctx.GetStub().GetState(key)
	if err != nil || b == nil {
		return nil, fmt.Errorf("parcel %s not found", parcelID)
	}
	var p Parcel
	json.Unmarshal(b, &p)
	return &p, nil
}

func (c *CamLandChaincode) TransferParcel(ctx contractapi.TransactionContextInterface, parcelID, fromID, toID string, amountFcfa int64) error {
	key := "parcel:" + parcelID
	b, err := ctx.GetStub().GetState(key)
	if err != nil || b == nil {
		return fmt.Errorf("parcel %s not found", parcelID)
	}
	var p Parcel
	json.Unmarshal(b, &p)
	if p.OwnerID != fromID {
		return fmt.Errorf("not owner")
	}
	if p.Status != "active" {
		return fmt.Errorf("parcel not available for transfer")
	}
	p.OwnerID = toID
	b, _ = json.Marshal(p)
	ctx.GetStub().PutState(key, b)
	return nil
}

func (c *CamLandChaincode) SetParcelStatus(ctx contractapi.TransactionContextInterface, parcelID, status string) error {
	key := "parcel:" + parcelID
	b, err := ctx.GetStub().GetState(key)
	if err != nil || b == nil {
		return fmt.Errorf("parcel %s not found", parcelID)
	}
	var p Parcel
	json.Unmarshal(b, &p)
	p.Status = status
	b, _ = json.Marshal(p)
	return ctx.GetStub().PutState(key, b)
}

func (c *CamLandChaincode) RecordTaxPayment(ctx contractapi.TransactionContextInterface, parcelID string, year int, amountFcfa int64) error {
	key := fmt.Sprintf("tax:%s:%d", parcelID, year)
	return ctx.GetStub().PutState(key, []byte(fmt.Sprintf("%d", amountFcfa)))
}

func (c *CamLandChaincode) DistributeFee(ctx contractapi.TransactionContextInterface, ref string, amountFcfa int64) error {
	// Record revenue split for accounting
	key := "fee:" + ref
	split := map[string]int64{
		"mindcaf":   amountFcfa * 40 / 100,
		"platform":  amountFcfa * 30 / 100,
		"council":   amountFcfa * 15 / 100,
		"notary":   amountFcfa * 10 / 100,
		"reserve":  amountFcfa - (amountFcfa*40/100 + amountFcfa*30/100 + amountFcfa*15/100 + amountFcfa*10/100),
	}
	b, _ := json.Marshal(split)
	return ctx.GetStub().PutState(key, b)
}

func main() {
	cc, err := contractapi.NewChaincode(&CamLandChaincode{})
	if err != nil {
		panic(err)
	}
	if err := cc.Start(); err != nil {
		panic(err)
	}
}
