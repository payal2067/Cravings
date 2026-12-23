import PersonalInformation from "./PersonalInformation";
import VehicleInformation from "./VehicleInformation";
import RiderDocuments from "./RiderDocuments";

const Index = ({ riderData, setRiderData }) => {
  const vehicleKey = JSON.stringify(riderData?.vehicleDetails);
  const documentsKey = JSON.stringify(riderData?.documents);

  return (
    <div className="overflow-y-auto h-full p-2 space-y-2">
      <PersonalInformation />
      <VehicleInformation
        key={vehicleKey}
        riderData={riderData}
        setRiderData={setRiderData}
      />
      <RiderDocuments
        key={documentsKey}
        riderData={riderData}
        setRiderData={setRiderData}
      />
    </div>
  );
};

export default Index;
