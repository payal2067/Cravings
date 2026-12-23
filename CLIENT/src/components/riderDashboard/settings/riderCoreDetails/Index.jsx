import RiderAddress from "./RiderAddress";
import RiderBankingDetails from "./RiderBankingDetails";

const Index = ({ riderData, setRiderData }) => {
  const addressKey = JSON.stringify([
    riderData?.currentAddress,
    riderData?.currentLocation,
  ]);
  const bankingKey = JSON.stringify(riderData?.financialDetails);

  return (
    <div className="overflow-y-auto h-full p-2 space-y-2">
      <RiderAddress
        key={addressKey}
        riderData={riderData}
        setRiderData={setRiderData}
      />
      <RiderBankingDetails
        key={bankingKey}
        riderData={riderData}
        setRiderData={setRiderData}
      />
    </div>
  );
};

export default Index;
