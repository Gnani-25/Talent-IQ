export default {
    async run(requestBody) {
        try {
            let response = await fetch(
                "https://agentbuilder3.ingenw-innovation-nonprod.deloitte.com/api/v1/prediction/25bb19e1-36e7-4267-9e33-b0e7b6fecd2d",
                {
                    headers: {
                        Authorization: "Bearer DeZeZrScX6e5ocvahxlDCqKWQgn8DzCcdhNrlkcG5BQ",
                        "Content-Type": "application/json"
                    },
                    method: "POST",
                    body: JSON.stringify({
                        question: JSON.stringify(requestBody)
                    })
                }
            );
            response = await response.json();
            const responseText = response.text;
            console.log("Evaluation API returned:", responseText);
            return responseText;
        } catch (err) {
            console.error("Error calling evaluation API:", err);
            throw err;
        }
    }
};

// using V2 api