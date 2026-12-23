import AddressBook from "../../common/AddressBook";

const AdminCoreDetails = () => {
  return (
    <AddressBook
      apiBase="/admin"
      defaultAddressType="work"
      title="Admin Address Book"
    />
  );
};

export default AdminCoreDetails;
