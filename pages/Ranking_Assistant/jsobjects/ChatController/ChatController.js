export default {

	// ��������� Send a message and get AI response ���������
	async sendMessage(userInput) {
		if (!userInput || userInput.trim() === '') return;

		const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

		// 1. Append user message
		const current = appsmith.store.chatMessages ?? [];
		const withUser = [
			...current,
			{ role: 'user', content: userInput.trim(), timestamp: now }
		];
		storeValue('chatMessages', withUser);
		storeValue('isLoading', true);

		// 2. Clear input
		resetWidget('InputMessage');

		// Constructing Payload with JD ID and UserInput

		const payload = {
			user_input : userInput.trim(),
			jd_id : 'ccebf150-733b-4e78-a099-63e6dd288ca1'
		}

		// 3. API Call
		try {
			const response = await fetch(
				"https://agentbuilder3.ingenw-innovation-nonprod.deloitte.com/api/v1/prediction/6936b8c3-7b30-417c-8bce-c13bff90ed67",   // ��� Replace with your actual URL
				{
					headers: {
						Authorization: "Bearer DeZeZrScX6e5ocvahxlDCqKWQgn8DzCcdhNrlkcG5BQ",  // ��� Replace with your token
						"Content-Type": "application/json"
					},
					method: "POST",
					body: JSON.stringify({
						question: JSON.stringify(payload),
					})
				}
			);

			const data = await response.json();

			// Agent Builder typically returns { text: "..." } ��� adjust key if different
			const aiText = data.text;

			const replyTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
			const withReply = [
				...withUser,
				{ role: 'assistant', content: aiText, timestamp: replyTime }
			];
			storeValue('chatMessages', withReply);

		} catch (err) {
			const errTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
			const withError = [
				...withUser,
				{
					role: 'assistant',
					content: '������ Something went wrong. Please try again.',
					isError: true,
					timestamp: errTime
				}
			];
			storeValue('chatMessages', withError);
		}

		storeValue('isLoading', false);
	},

	// ��������� Reset the entire conversation ���������
	resetChat() {
		storeValue('chatMessages', []);
		storeValue('isLoading', false);
		resetWidget('InputMessage');
	}

};