const Test = () => {
  if ("geolocation" in navigator) {
    console.log("Location Available");
  } else {
    console.log("Location NOT Available");
  }

  navigator.geolocation.getCurrentPosition((position) => {
    console.log(position.coords.latitude, position.coords.longitude);
  });

  return (
    <>
      <div className="h-screen">Test</div>
    </>
  );
};

export default Test;
